<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Required field
$id = isset($_POST['id']) ? (int)$_POST['id'] : 0;

// Validate
if ($id <= 0) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Variant id is required."]);
    exit;
}

// Verify variant exists
$check = $conn->prepare("SELECT id FROM Product_Variants WHERE id = ?");
$check->bind_param("i", $id);
$check->execute();
$check->store_result();

if ($check->num_rows === 0) {
    http_response_code(404);
    echo json_encode(["success" => false, "message" => "Variant not found."]);
    $check->close();
    $conn->close();
    exit;
}
$check->close();

// Delete variant
$stmt = $conn->prepare("DELETE FROM Product_Variants WHERE id = ?");
$stmt->bind_param("i", $id);

if ($stmt->execute()) {
    echo json_encode(["success" => true, "id" => $id]);
} else {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Failed to delete variant."]);
}

$stmt->close();
$conn->close();
?>