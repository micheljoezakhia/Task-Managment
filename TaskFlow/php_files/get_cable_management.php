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
 * Get ALL pieces for a cable product (for management view)
 * Unlike get_cable_pieces.php which only returns IN_STOCK pieces for ordering,
 * this returns ALL pieces regardless of status for management purposes.
 */

$productId = (int)($_GET['product_id'] ?? 0);

if ($productId <= 0) {
    json_error("product_id is required");
}

try {
    // Verify it's a cable product
    $stProd = $conn->prepare("
        SELECT id, name, quantity, provisional 
        FROM Products 
        WHERE id = ? AND brand = 'CableCuts'
    ");
    $stProd->bind_param("i", $productId);
    $stProd->execute();
    $product = $stProd->get_result()->fetch_assoc();
    $stProd->close();
    
    if (!$product) {
        json_error("Cable product not found", 404);
    }
    
    // Get all pieces with allocation info
    $stPieces = $conn->prepare("
        SELECT 
            cp.id,
            cp.length_m,
            cp.status,
            cp.reserved_order_item_id,
            cp.created_at,
            cp.updated_at,
            CASE 
                WHEN cp.reserved_order_item_id IS NOT NULL THEN o.id
                ELSE NULL
            END as order_id,
            CASE 
                WHEN cp.reserved_order_item_id IS NOT NULL THEN CONCAT('Order #', o.id)
                ELSE NULL
            END as order_reference
        FROM CablePieces cp
        LEFT JOIN inv_order_items oi ON oi.id = cp.reserved_order_item_id
        LEFT JOIN inv_orders o ON o.id = oi.order_id
        WHERE cp.product_id = ?
          AND cp.status IN ('IN_STOCK', 'RESERVED')
        ORDER BY 
            CASE cp.status
                WHEN 'IN_STOCK' THEN 1
                WHEN 'RESERVED' THEN 2
                WHEN 'CONSUMED' THEN 3
            END,
            cp.length_m DESC,
            cp.id ASC
    ");
    $stPieces->bind_param("i", $productId);
    $stPieces->execute();
    $result = $stPieces->get_result();
    
    $pieces = [];
    $totals = [
        'in_stock' => 0.0,
        'reserved' => 0.0,
        'consumed' => 0.0,
        'all' => 0.0,
    ];
    
    while ($row = $result->fetch_assoc()) {
        $length = (float)$row['length_m'];
        $status = $row['status'];
        
        $pieces[] = [
            'id' => (int)$row['id'],
            'length_m' => $length,
            'status' => $status,
            'reserved_order_item_id' => $row['reserved_order_item_id'] ? (int)$row['reserved_order_item_id'] : null,
            'order_id' => $row['order_id'] ? (int)$row['order_id'] : null,
            'order_reference' => $row['order_reference'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
            'can_delete' => $status === 'IN_STOCK', // Can only delete IN_STOCK pieces
        ];
        
        // Calculate totals
        $totals['all'] += $length;
        if ($status === 'IN_STOCK') $totals['in_stock'] += $length;
        if ($status === 'RESERVED') $totals['reserved'] += $length;
        if ($status === 'CONSUMED') $totals['consumed'] += $length;
    }
    $stPieces->close();
    
    // Calculate reconciliation status
    $productQty = (float)$product['quantity'];
    $isReconciled = abs($productQty - $totals['in_stock']) < 0.01;
    
    json_ok([
        'product' => [
            'id' => (int)$product['id'],
            'name' => $product['name'],
            'quantity' => $productQty,
            'provisional' => (float)$product['provisional'],
        ],
        'pieces' => $pieces,
        'totals' => $totals,
        'is_reconciled' => $isReconciled,
        'discrepancy' => $productQty - $totals['in_stock'],
    ]);

} catch (Throwable $e) {
    json_error("Failed to fetch cable pieces: " . $e->getMessage(), 500);
}
?>