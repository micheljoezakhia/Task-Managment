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

$procurement_id = isset($input["procurement_id"]) ? (int)$input["procurement_id"] : 0;
$supplier_id    = isset($input["supplier_id"]) ? (int)$input["supplier_id"] : 0;
$expected_date  = $input["expected_date"] ?? null;
$project_id     = array_key_exists("project_id", $input) ? $input["project_id"] : null; // procurement-level (legacy)
$items          = $input["items"] ?? [];

if ($procurement_id <= 0) json_error("Missing procurement_id");
if ($supplier_id <= 0 || !$expected_date || !is_array($items) || count($items) === 0) {
  json_error("Missing fields");
}

// Normalize procurement-level project_id (NULL allowed)
if ($project_id === "" || $project_id === false) $project_id = null;
if ($project_id !== null) $project_id = (int)$project_id;

/* -------------------------------------------------
   Normalize items: merge duplicates by product_id + project_id
------------------------------------------------- */
$normalized = [];
foreach ($items as $it) {
  $pid = (int)($it["product_id"] ?? 0);
  $qty = (int)($it["qty"] ?? 0);
  $notes = trim($it["notes"] ?? "");
  $notes = ($notes === "") ? null : $notes;

  // item-level project
  $item_project_id = array_key_exists("project_id", $it) ? $it["project_id"] : null;
  if ($item_project_id === "" || $item_project_id === false) $item_project_id = null;
  if ($item_project_id !== null) $item_project_id = (int)$item_project_id;

  if ($pid <= 0) json_error("Invalid product_id in items");
  if ($qty <= 0) json_error("Quantity must be > 0");

  $key = $pid . "_" . ($item_project_id ?? "null");

  if (!isset($normalized[$key])) {
    $normalized[$key] = [
      "product_id" => $pid,
      "project_id" => $item_project_id,
      "qty"        => 0,
      "notes"      => $notes
    ];
  }

  $normalized[$key]["qty"] += $qty;

  // keep first non-null notes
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
   Procurement-level project check (legacy support)
------------------------------------------------- */
if ($project_id !== null) {
  $cp = $conn->prepare("SELECT id FROM NewProjects WHERE id = ?");
  $cp->bind_param("i", $project_id);
  $cp->execute();
  $cp->store_result();
  if ($cp->num_rows === 0) json_error("Invalid procurement-level project");
  $cp->close();
}

/* -------------------------------------------------
   Item-level project validation
------------------------------------------------- */
$project_ids_to_check = [];
foreach ($normalized as $item) {
  if ($item["project_id"] !== null) $project_ids_to_check[$item["project_id"]] = true;
}

if (!empty($project_ids_to_check)) {
  $placeholders = implode(',', array_fill(0, count($project_ids_to_check), '?'));
  $types = str_repeat('i', count($project_ids_to_check));

  $checkProjects = $conn->prepare("SELECT id FROM NewProjects WHERE id IN ($placeholders)");
  $checkProjects->bind_param($types, ...array_keys($project_ids_to_check));
  $checkProjects->execute();
  $result = $checkProjects->get_result();

  $valid = [];
  while ($row = $result->fetch_assoc()) $valid[(int)$row["id"]] = true;
  $checkProjects->close();

  foreach (array_keys($project_ids_to_check) as $pid) {
    if (!isset($valid[(int)$pid])) json_error("Invalid project_id in items: $pid");
  }
}

$conn->begin_transaction();

try {
  /* -------------------------------------------------
     Lock procurement row
  ------------------------------------------------- */
  $lock = $conn->prepare("SELECT id, status FROM procurements WHERE id = ? FOR UPDATE");
  $lock->bind_param("i", $procurement_id);
  $lock->execute();
  $proc = $lock->get_result()->fetch_assoc();
  $lock->close();

  if (!$proc) json_error("Procurement not found", 404);

  // IMPORTANT: we only edit pending procurements (fits your workflow with Finish button)
  if ($proc["status"] !== "pending") {
    json_error("Only pending procurements can be edited", 409);
  }

  /* -------------------------------------------------
     Fetch existing items (preserve received_qty!)
     Key by product_id + project_id
  ------------------------------------------------- */
  $oldStmt = $conn->prepare("
    SELECT id, product_id, project_id, ordered_qty, received_qty, notes
    FROM procurement_items
    WHERE procurement_id = ?
    FOR UPDATE
  ");
  $oldStmt->bind_param("i", $procurement_id);
  $oldStmt->execute();
  $oldRes = $oldStmt->get_result();

  $old = []; // key => data
  while ($r = $oldRes->fetch_assoc()) {
    $pid = (int)$r["product_id"];
    $proj = $r["project_id"];
    $proj = ($proj === null) ? null : (int)$proj;
    $key = $pid . "_" . ($proj ?? "null");

    $old[$key] = [
      "row_id"      => (int)$r["id"],
      "product_id"  => $pid,
      "project_id"  => $proj,
      "ordered_qty" => (int)$r["ordered_qty"],
      "received_qty"=> (int)$r["received_qty"],
      "notes"       => $r["notes"],
    ];
  }
  $oldStmt->close();

  if (empty($old)) {
    json_error("No items found for procurement");
  }

  /* -------------------------------------------------
     Compute provisional delta per product
     Rule:
       delta = new_ordered - old_ordered
     BUT: validate new_ordered >= received
     Also handle removals safely (only if received = 0)
  ------------------------------------------------- */
  $allKeys = array_unique(array_merge(array_keys($old), array_keys($normalized)));

  $provDeltaByProduct = []; // pid => signed int
  $actions = []; // to apply updates/inserts/deletes safely

  foreach ($allKeys as $key) {
    $oldItem = $old[$key] ?? null;
    $newItem = $normalized[$key] ?? null;

    $oldOrdered = $oldItem ? (int)$oldItem["ordered_qty"] : 0;
    $received   = $oldItem ? (int)$oldItem["received_qty"] : 0;

    $newOrdered = $newItem ? (int)$newItem["qty"] : 0;

    // If removing an item (newOrdered = 0)
    if ($newOrdered === 0 && $oldItem) {
      if ($received > 0) {
        json_error("Cannot remove item '{$oldItem['product_id']}' because received_qty = {$received}. Return items first or finish procurement.");
      }
      // delta = -oldOrdered
      $delta = 0 - $oldOrdered;
      $pid = (int)$oldItem["product_id"];
      $provDeltaByProduct[$pid] = ($provDeltaByProduct[$pid] ?? 0) + $delta;

      $actions[] = ["type" => "delete", "row_id" => (int)$oldItem["row_id"]];
      continue;
    }

    // If adding a new item (oldOrdered = 0)
    if ($newOrdered > 0 && !$oldItem && $newItem) {
      // delta = +newOrdered
      $delta = $newOrdered - 0;
      $pid = (int)$newItem["product_id"];
      $provDeltaByProduct[$pid] = ($provDeltaByProduct[$pid] ?? 0) + $delta;

      $actions[] = [
        "type" => "insert",
        "product_id" => (int)$newItem["product_id"],
        "project_id" => $newItem["project_id"], // can be null
        "ordered_qty" => $newOrdered,
        "notes" => $newItem["notes"]
      ];
      continue;
    }

    // If updating an existing item
    if ($oldItem && $newItem) {
      // validate new cannot be less than received
      if ($newOrdered < $received) {
        json_error("New qty ({$newOrdered}) cannot be less than already received ({$received}) for product_id {$oldItem['product_id']}");
      }

      $delta = $newOrdered - $oldOrdered;
      if ($delta !== 0) {
        $pid = (int)$oldItem["product_id"];
        $provDeltaByProduct[$pid] = ($provDeltaByProduct[$pid] ?? 0) + $delta;
      }

      $actions[] = [
        "type" => "update",
        "row_id" => (int)$oldItem["row_id"],
        "ordered_qty" => $newOrdered,
        "notes" => $newItem["notes"]
      ];
    }
  }

  /* -------------------------------------------------
     Apply header updates
  ------------------------------------------------- */
  $up = $conn->prepare("
    UPDATE procurements
    SET supplier_id = ?, project_id = ?, expected_date = ?
    WHERE id = ?
  ");
  $up->bind_param("iisi", $supplier_id, $project_id, $expected_date, $procurement_id);
  $up->execute();
  $up->close();

  /* -------------------------------------------------
     Apply Products.provisional deltas
     (single update per product id)
  ------------------------------------------------- */
  if (!empty($provDeltaByProduct)) {
    $updProv = $conn->prepare("
      UPDATE Products
      SET provisional = provisional + ?
      WHERE id = ?
    ");
    foreach ($provDeltaByProduct as $pid => $delta) {
      if ($delta === 0) continue;
      $updProv->bind_param("ii", $delta, $pid);
      $updProv->execute();
    }
    $updProv->close();
  }

  /* -------------------------------------------------
     Apply item changes (update / insert / delete)
  ------------------------------------------------- */
  $updItem = $conn->prepare("
    UPDATE procurement_items
    SET ordered_qty = ?, notes = ?
    WHERE id = ?
  ");

  $insItem = $conn->prepare("
    INSERT INTO procurement_items (procurement_id, product_id, project_id, ordered_qty, received_qty, notes)
    VALUES (?, ?, ?, ?, 0, ?)
  ");

  $delItem = $conn->prepare("DELETE FROM procurement_items WHERE id = ?");

  foreach ($actions as $a) {
    if ($a["type"] === "update") {
      $oq = (int)$a["ordered_qty"];
      $notes = $a["notes"];
      $rid = (int)$a["row_id"];
      $updItem->bind_param("isi", $oq, $notes, $rid);
      $updItem->execute();
    }

    if ($a["type"] === "insert") {
      $pid = (int)$a["product_id"];
      $proj = $a["project_id"]; // can be null
      $oq = (int)$a["ordered_qty"];
      $notes = $a["notes"];

      $insItem->bind_param("iiiis", $procurement_id, $pid, $proj, $oq, $notes);
      $insItem->execute();
    }

    if ($a["type"] === "delete") {
      $rid = (int)$a["row_id"];
      $delItem->bind_param("i", $rid);
      $delItem->execute();
    }
  }

  $updItem->close();
  $insItem->close();
  $delItem->close();

  $conn->commit();
  json_ok(["procurement_id" => $procurement_id]);

} catch (Exception $e) {
  $conn->rollback();
  json_error($e->getMessage(), 500);
}
