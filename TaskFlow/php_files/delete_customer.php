<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

$input = json_decode(file_get_contents("php://input"), true);
$id = (int)($input['id'] ?? 0);

if ($id <= 0) {
    echo json_encode(["success" => false, "error" => "Invalid ID"]);
    exit;
}

$stmt = $conn->prepare("DELETE FROM Customers WHERE id = ?");
$stmt->bind_param("i", $id);

echo json_encode(["success" => $stmt->execute()]);
