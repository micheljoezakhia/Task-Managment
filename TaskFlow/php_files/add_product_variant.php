<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Required fields
$product_id    = isset($_POST['product_id'])    ? (int)$_POST['product_id']      : 0;
$variant_name  = trim($_POST['variant_name']  ?? "");
$variant_value = trim($_POST['variant_value'] ?? "");

// Validate
if ($product_id <= 0 || $variant_name === "" || $variant_value === "") {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "product_id, variant_name and variant_value are required."]);
    exit;
}

// Verify product exists
$check = $conn->prepare("SELECT id FROM Products WHERE id = ?");
$check->bind_param("i", $product_id);
$check->execute();
$check->store_result();

if ($check->num_rows === 0) {
    http_response_code(404);
    echo json_encode(["success" => false, "message" => "Product not found."]);
    $check->close();
    $conn->close();
    exit;
}
$check->close();

// Insert variant
$stmt = $conn->prepare("INSERT INTO Product_Variants (product_id, variant_name, variant_value) VALUES (?, ?, ?)");
$stmt->bind_param("iss", $product_id, $variant_name, $variant_value);

if ($stmt->execute()) {
    $new_id = (int)$conn->insert_id;
    echo json_encode([
        "success"       => true,
        "id"            => $new_id,
        "product_id"    => $product_id,
        "variant_name"  => $variant_name,
        "variant_value" => $variant_value
    ]);
} else {
    http_response_code(500);
    echo json_encode(["success" => false, "message" => "Failed to add variant."]);
}

$stmt->close();
$conn->close();
?>