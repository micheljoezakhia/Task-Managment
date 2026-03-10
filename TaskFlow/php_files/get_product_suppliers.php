<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

$product_id = intval($_GET['product_id'] ?? 0);

if (!$product_id) {
    echo json_encode([
        "success" => false,
        "message" => "product_id is required."
    ]);
    exit;
}

try {
    $stmt = $conn->prepare("
        SELECT 
            ps.id AS relation_id,
            s.id AS supplier_id,
            s.name,
            s.email,
            s.phone
        FROM ProductSuppliers ps
        JOIN Suppliers s ON ps.supplier_id = s.id
        WHERE ps.product_id = ?
        ORDER BY s.name ASC
    ");
    $stmt->bind_param("i", $product_id);
    $stmt->execute();

    $result = $stmt->get_result();

    echo json_encode([
        "success" => true,
        "data" => $result->fetch_all(MYSQLI_ASSOC)
    ]);

} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}
