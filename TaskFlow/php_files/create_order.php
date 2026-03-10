<?php
require_once 'cors.php';
require_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "error" => $msg]);
    exit;
}

function json_ok($data = []) {
    echo json_encode(["success" => true] + $data);
    exit;
}

// ----------------------------------------
// PARSE PAYLOAD
// ----------------------------------------
$payload = json_decode(file_get_contents("php://input"), true);
if (!is_array($payload)) json_error("Invalid JSON payload");

$user_id         = intval($payload["user_id"] ?? 0);
$order_type      = $payload["order_type"] ?? "";
$project_id      = intval($payload["project_id"] ?? 0);
$distribution_id = intval($payload["distribution_id"] ?? 0);
$aftersales_id   = intval($payload["aftersales_id"] ?? 0);
$items           = $payload["items"] ?? [];

// ----------------------------------------
// VALIDATION
// ----------------------------------------
if ($user_id <= 0) json_error("user_id is required");

/**
 * ✅ FIXED:
 * - AFTERSALES → AFTER_SALES (matches DB enum)
 * - Everything else unchanged
 */
$valid_types = ["PROJECT", "DISTRIBUTION", "AFTER_SALES"];
if (!in_array($order_type, $valid_types, true)) {
    json_error("order_type must be PROJECT, DISTRIBUTION, or AFTER_SALES");
}

if (!is_array($items) || count($items) === 0) {
    json_error("items[] must contain at least one item");
}

switch ($order_type) {
    case "PROJECT":
        if ($project_id <= 0) json_error("project_id required for PROJECT orders");
        break;

    case "DISTRIBUTION":
        if ($distribution_id <= 0) json_error("distribution_id required for DISTRIBUTION orders");
        break;

    case "AFTER_SALES":
        if ($aftersales_id <= 0) json_error("aftersales_id required for AFTER_SALES orders");
        break;
}

// ----------------------------------------
// NORMALIZE OPTIONAL FIELDS TO NULL
// ----------------------------------------
$project_id      = $project_id > 0 ? $project_id : null;
$distribution_id = $distribution_id > 0 ? $distribution_id : null;
$aftersales_id   = $aftersales_id > 0 ? $aftersales_id : null;

// ----------------------------------------
// BEGIN TRANSACTION
// ----------------------------------------
$conn->begin_transaction();

try {
    // ----------------------------------------
    // INSERT ORDER HEADER
    // ----------------------------------------
    $stmt = $conn->prepare("
        INSERT INTO inv_orders
        (order_date, user_id, project_id, order_type, distribution_id, aftersales_id, status)
        VALUES (NOW(), ?, ?, ?, ?, ?, 'Pending')
    ");

    // i = int, s = string
    $stmt->bind_param(
        "iisii",
        $user_id,
        $project_id,
        $order_type,
        $distribution_id,
        $aftersales_id
    );

    $stmt->execute();
    $order_id = $stmt->insert_id;
    $stmt->close();

    // ----------------------------------------
    // PREPARE ORDER ITEM INSERT
    // ----------------------------------------
    $stmtItem = $conn->prepare("
        INSERT INTO inv_order_items 
        (order_id, product_id, quantity, status, notes)
        VALUES (?, ?, ?, 'REQUESTED', ?)
    ");

    $stmtProv = $conn->prepare("
        UPDATE Products
        SET provisional = COALESCE(provisional, quantity) - ?
        WHERE id = ?
    ");

    foreach ($items as $it) {
        $pid   = intval($it["product_id"] ?? 0);
        $qty = (float)($it["quantity"] ?? 0);
        $notes = $it["notes"] ?? null;

        if ($pid <= 0 || $qty <= 0) {
            throw new Exception("Invalid item: product_id and quantity must be > 0");
        }

        // Insert item
        $stmtItem->bind_param("iids", $order_id, $pid, $qty, $notes);
        $stmtItem->execute();

        // Update provisional stock
        $stmtProv->bind_param("di", $qty, $pid);
        $stmtProv->execute();
    }

    $stmtItem->close();
    $stmtProv->close();

    // NOTIFY STOCK MANAGER(S)
    
    notifyStockManagersOrderCreated(
        $conn,
        (int)$order_id,
        (int)$user_id,
        (string)$order_type,
        $project_id,
        $distribution_id,
        $aftersales_id
    );
    $conn->commit();
    json_ok(["order_id" => $order_id]);

} catch (Throwable $e) {
    $conn->rollback();
    json_error("Order creation failed: " . $e->getMessage(), 500);
}
?>
