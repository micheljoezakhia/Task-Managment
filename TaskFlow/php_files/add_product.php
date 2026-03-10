<?php
include_once 'cors.php';
include_once 'db_connection.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["success" => false, "message" => "Only POST method allowed"]);
    exit;
}

// Ensure required fields exist
if (!isset($_POST['name']) || !strlen(trim($_POST['name']))) {
    http_response_code(400);
    echo json_encode(["success" => false, "message" => "Missing required field: name"]);
    exit;
}

// Receive fields (from FormData)
$name        = $conn->real_escape_string(trim($_POST['name']));
$brand       = isset($_POST['brand']) ? $conn->real_escape_string($_POST['brand']) : "";
$category    = isset($_POST['category']) ? $conn->real_escape_string($_POST['category']) : "";
$subcategory = isset($_POST['subcategory']) ? $conn->real_escape_string($_POST['subcategory']) : "";

// Your schema requires these NOT NULL fields:
$quantity    = 0; 
$provisional = 0;
$acc_code    = 0;

// Insert product
$sql = "
    INSERT INTO Products (name, brand, category, subcategory, quantity, provisional, Acc_Code)
    VALUES ('$name', '$brand', '$category', '$subcategory', $quantity, $provisional, $acc_code)
";

if ($conn->query($sql)) {
    echo json_encode([
        "success" => true,
        "message" => "Product created successfully",
        "product_id" => $conn->insert_id
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "message" => "Database error: " . $conn->error
    ]);
}

$conn->close();
?>
