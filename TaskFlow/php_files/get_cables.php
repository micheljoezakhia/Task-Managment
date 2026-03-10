<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "error" => $msg]);
    exit;
}

function json_ok($data = []) {
    echo json_encode(["success" => true] + $data);
    exit;
}

/**
 * Get all cable products with piece counts and totals
 */
try {
    $sql = "
    SELECT 
        p.id,
        p.name,
        p.brand,
        p.category,
        p.subcategory,
        p.quantity,
        p.provisional,
        COUNT(cp.id) as piece_count,
        COALESCE(SUM(CASE WHEN cp.status = 'IN_STOCK' THEN cp.length_m ELSE 0 END), 0) as total_in_stock_m,
        COALESCE(SUM(CASE WHEN cp.status = 'RESERVED' THEN cp.length_m ELSE 0 END), 0) as total_reserved_m,
        COALESCE(SUM(cp.length_m), 0) as total_all_pieces_m
    FROM Products p
    LEFT JOIN CablePieces cp ON cp.product_id = p.id
    WHERE p.brand IN ('Cables', 'CableCuts')
    GROUP BY p.id
    ORDER BY p.name ASC
    ";

    $result = $conn->query($sql);
    
    $cables = [];
    while ($row = $result->fetch_assoc()) {
        $quantity = (float)$row['quantity'];
        $totalInStock = (float)$row['total_in_stock_m'];
        
        // Check if quantity matches IN_STOCK pieces total
        $isReconciled = abs($quantity - $totalInStock) < 0.01;
        
        $cables[] = [
            'id' => (int)$row['id'],
            'name' => $row['name'],
            'brand' => $row['brand'],
            'category' => $row['category'],
            'subcategory' => $row['subcategory'],
            'quantity' => $quantity,
            'provisional' => (float)$row['provisional'],
            'piece_count' => (int)$row['piece_count'],
            'total_in_stock_m' => $totalInStock,
            'total_reserved_m' => (float)$row['total_reserved_m'],
            'total_all_pieces_m' => (float)$row['total_all_pieces_m'],
            'is_reconciled' => $isReconciled,
            'discrepancy' => $quantity - $totalInStock,
        ];
    }
    
    json_ok(['cables' => $cables]);

} catch (Throwable $e) {
    json_error("Failed to fetch cables: " . $e->getMessage(), 500);
}
?>