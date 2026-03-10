<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

$product_id  = intval($_POST['product_id'] ?? 0);
$supplier_id = intval($_POST['supplier_id'] ?? 0);

if (!$product_id || !$supplier_id) {
    echo json_encode([
        "success" => false,
        "message" => "Missing product_id or supplier_id."
    ]);
    exit;
}

try {
    $check = $conn->prepare("
        SELECT id FROM ProductSuppliers 
        WHERE product_id = ? AND supplier_id = ?
        LIMIT 1
    ");
    $check->bind_param("ii", $product_id, $supplier_id);
    $check->execute();
    $exists = $check->get_result()->fetch_assoc();

    if ($exists) {
        echo json_encode([
            "success" => false,
            "message" => "Supplier already assigned to this product."
        ]);
        exit;
    }

    $stmt = $conn->prepare("
        INSERT INTO ProductSuppliers (product_id, supplier_id)
        VALUES (?, ?)
    ");
    $stmt->bind_param("ii", $product_id, $supplier_id);
    $stmt->execute();

    echo json_encode([
        "success" => true,
        "message" => "Supplier assigned successfully."
    ]);

} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}
