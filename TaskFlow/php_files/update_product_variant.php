<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Required fields
$id            = isset($_POST['id'])            ? (int)$_POST['id']               : 0;
$variant_name  = trim($_POST['variant_name']  ?? "");
$variant_value = trim($_POST['variant_value'] ?? "");

// Validate
if ($id <= 0 || $variant_name === "" || $variant_value === "") {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "id, variant_name and variant_value are required."]);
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

// Update variant
$stmt = $conn->prepare("UPDATE Product_Variants SET variant_name = ?, variant_value = ? WHERE id = ?");
$stmt->bind_param("ssi", $variant_name, $variant_value, $id);

if ($stmt->execute()) {
    echo json_encode([
        "success"       => true,
        "id"            => $id,
        "variant_name"  => $variant_name,
        "variant_value" => $variant_value
    ]);
} else {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Failed to update variant."]);
}

$stmt->close();
$conn->close();
?>