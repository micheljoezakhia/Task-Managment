<?php
require_once 'cors.php';
require_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

$data = json_decode(file_get_contents("php://input"), true);

$itemId = (int)($data['inv_order_item_id'] ?? 0);

if ($itemId <= 0) {
  echo json_encode([
    "success" => false,
    "error" => "Invalid item"
  ]);
  exit;
}

// ------------------------------------
// UPDATE ITEM STATUS
// ------------------------------------
$stmt = $conn->prepare("
  UPDATE inv_order_items
  SET status = 'READY'
  WHERE id = ?
    AND status = 'REQUESTED'
");
$stmt->bind_param("i", $itemId);
$stmt->execute();

if ($stmt->affected_rows === 0) {
  $stmt->close();
  echo json_encode([
    "success" => false,
    "error" => "Item not found or already processed"
  ]);
  exit;
}

$stmt->close();

// ------------------------------------
// NOTIFY ORDER CREATOR
// ------------------------------------
notifyOrderItemReady($conn, $itemId);

echo json_encode(["success" => true]);
$conn->close();
