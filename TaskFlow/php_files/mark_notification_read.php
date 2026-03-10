<?php
require_once 'cors.php';
require_once 'db_connection.php';

$data = json_decode(file_get_contents("php://input"), true);
$notification_id = $data['notification_id'] ?? null;

if (!$notification_id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing notification_id"]);
    exit;
}

$stmt = $conn->prepare("UPDATE Notifications SET is_read = 1 WHERE id = ?");
$stmt->bind_param("i", $notification_id);
$success = $stmt->execute();

if ($success) {
    echo json_encode(["success" => true]);
} else {
    http_response_code(500);
    echo json_encode(["success" => false, "error" => "Failed to update notification"]);
}

$stmt->close();
$conn->close();
?>
