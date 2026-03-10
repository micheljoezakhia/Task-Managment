<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

$name    = trim($_POST['name']    ?? '');
$email   = trim($_POST['email']   ?? '');
$phone   = trim($_POST['phone']   ?? '');
$address = trim($_POST['address'] ?? '');


if ($name === '') {
    echo json_encode([
        "success" => false,
        "message" => "Supplier name is required."
    ]);
    exit;
}

try {
    $stmt = $conn->prepare("
        INSERT INTO Suppliers (name, email, phone, address)
        VALUES (?, ?, ?, ?)
    ");
    $stmt->bind_param("ssss", $name, $email, $phone, $address);
    $stmt->execute();

    echo json_encode([
        "success" => true,
        "supplier_id" => $stmt->insert_id
    ]);
} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}
