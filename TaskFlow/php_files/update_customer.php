<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

$input = json_decode(file_get_contents("php://input"), true);

$id      = (int)($input['id'] ?? 0);
$name    = trim($input['name'] ?? '');
$email   = trim($input['email'] ?? '');
$phone   = trim($input['phone'] ?? '');
$address = trim($input['address'] ?? '');

if ($id <= 0 || $name === '') {
    echo json_encode(["success" => false, "error" => "Invalid data"]);
    exit;
}

$stmt = $conn->prepare("
  UPDATE Customers
  SET name = ?, email = ?, phone = ?, address = ?
  WHERE id = ?
");

$stmt->bind_param("ssssi", $name, $email, $phone, $address, $id);

if ($stmt->execute()) {
    echo json_encode(["success" => true]);
} else {
    echo json_encode(["success" => false, "error" => "Update failed"]);
}
