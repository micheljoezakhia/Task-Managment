<?php
require_once 'cors.php';
require_once 'db_connection.php';
header("Content-Type: application/json");

function json_error($msg, $code = 400) {
  http_response_code($code);
  echo json_encode(["success" => false, "error" => $msg]);
  exit;
}
function json_ok($data = []) {
  echo json_encode(["success" => true] + $data);
  exit;
}

$input = json_decode(file_get_contents("php://input"), true) ?? [];

$user_id       = isset($input["user_id"]) ? (int)$input["user_id"] : 0;
$expected_date = $input["expected_date"] ?? null;
$supplier_id   = isset($input["supplier_id"]) ? (int)$input["supplier_id"] : 0;
$project_id    = array_key_exists("project_id", $input) ? $input["project_id"] : null; // procurement-level (legacy)
$items         = $input["items"] ?? [];

if ($user_id <= 0 || !$expected_date || $supplier_id <= 0 || !is_array($items) || empty($items)) {
    json_error("Missing required fields");
}

// Normalize procurement-level project_id (NULL allowed)
if ($project_id === "" || $project_id === false) $project_id = null;
if ($project_id !== null) $project_id = (int)$project_id;

// Validate and normalize items
$normalized = [];
foreach ($items as $it) {
  $pid = (int)($it["product_id"] ?? 0);
  $qty = (int)($it["qty"] ?? 0);
  $notes = trim($it["notes"] ?? "");
  $notes = ($notes === "") ? null : $notes;
  
  // 🔑 ITEM-LEVEL PROJECT
  $item_project_id = array_key_exists("project_id", $it) ? $it["project_id"] : null;
  if ($item_project_id === "" || $item_project_id === false) $item_project_id = null;
  if ($item_project_id !== null) $item_project_id = (int)$item_project_id;

  if ($pid <= 0) json_error("Invalid product_id in items");
  if ($qty <= 0) json_error("Quantity must be > 0");

  // Key by product_id AND project_id
  $key = $pid . "_" . ($item_project_id ?? "null");
  
  if (!isset($normalized[$key])) {
    $normalized[$key] = [
      "product_id" => $pid,
      "project_id" => $item_project_id,
      "qty" => 0,
      "notes" => $notes
    ];
  }
  $normalized[$key]["qty"] += $qty;

  if ($normalized[$key]["notes"] === null && $notes !== null) {
    $normalized[$key]["notes"] = $notes;
  }
}

/* -------------------------------------------------
   Supplier existence check
------------------------------------------------- */
$check = $conn->prepare("SELECT id FROM Suppliers WHERE id = ?");
$check->bind_param("i", $supplier_id);
$check->execute();
$check->store_result();
if ($check->num_rows === 0) json_error("Invalid supplier");
$check->close();

/* -------------------------------------------------
   Procurement-level project check (if provided)
------------------------------------------------- */
if ($project_id !== null) {
    $checkProject = $conn->prepare("SELECT id FROM NewProjects WHERE id = ?");
    $checkProject->bind_param("i", $project_id);
    $checkProject->execute();
    $checkProject->store_result();
    if ($checkProject->num_rows === 0) json_error("Invalid procurement-level project");
    $checkProject->close();
}

/* -------------------------------------------------
   Item-level project validation
------------------------------------------------- */
$project_ids_to_check = [];
foreach ($normalized as $item) {
  if ($item["project_id"] !== null) {
    $project_ids_to_check[$item["project_id"]] = true;
  }
}

if (!empty($project_ids_to_check)) {
  $placeholders = implode(',', array_fill(0, count($project_ids_to_check), '?'));
  $types = str_repeat('i', count($project_ids_to_check));
  
  $checkProjects = $conn->prepare("SELECT id FROM NewProjects WHERE id IN ($placeholders)");
  $checkProjects->bind_param($types, ...array_keys($project_ids_to_check));
  $checkProjects->execute();
  $result = $checkProjects->get_result();
  
  $valid_projects = [];
  while ($row = $result->fetch_assoc()) {
    $valid_projects[$row['id']] = true;
  }
  $checkProjects->close();
  
  foreach (array_keys($project_ids_to_check) as $proj_id) {
    if (!isset($valid_projects[$proj_id])) {
      json_error("Invalid project_id in items: $proj_id");
    }
  }
}

/* -------------------------------------------------
   TRANSACTION
------------------------------------------------- */
$conn->begin_transaction();

try {
    // Insert procurement (project_id nullable - legacy support)
    $stmt = $conn->prepare("
        INSERT INTO procurements (
            user_id,
            supplier_id,
            project_id,
            expected_date,
            status,
            created_at
        )
        VALUES (?, ?, ?, ?, 'pending', NOW())
    ");

    $stmt->bind_param(
        "iiis",
        $user_id,
        $supplier_id,
        $project_id,
        $expected_date
    );

    $stmt->execute();
    $procurement_id = $stmt->insert_id;
    $stmt->close();

    // Insert items + update provisional
    $itemStmt = $conn->prepare("
        INSERT INTO procurement_items (
            procurement_id,
            product_id,
            project_id,
            ordered_qty,
            notes
        )
        VALUES (?, ?, ?, ?, ?)
    ");

    $updateProv = $conn->prepare("
        UPDATE Products
        SET provisional = provisional + ?
        WHERE id = ?
    ");

    foreach ($normalized as $item) {
        $pid = $item["product_id"];
        $item_proj = $item["project_id"]; // 🔑 item-level project
        $qty = $item["qty"];
        $notes = $item["notes"];

        $itemStmt->bind_param(
            "iiiis",
            $procurement_id,
            $pid,
            $item_proj, // 🔑 can differ per item
            $qty,
            $notes
        );
        $itemStmt->execute();

        $updateProv->bind_param("ii", $qty, $pid);
        $updateProv->execute();
    }

    $itemStmt->close();
    $updateProv->close();

    $conn->commit();
    json_ok(["procurement_id" => $procurement_id]);

} catch (Exception $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}