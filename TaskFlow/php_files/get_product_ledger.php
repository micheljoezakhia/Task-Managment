<?php
require_once 'cors.php';
require_once 'db_connection.php';

$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;
$userRole = $_SERVER['HTTP_X_USER_ROLE'] ?? null;

if (!$userId || ($userRole !== 'admin' && $userId != '115')) {
    http_response_code(403);
    echo json_encode(['success' => false, 'error' => 'Unauthorized']);
    exit;
}

$product_id = $_GET['product_id'] ?? null;

if (!$product_id) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Missing product_id']);
    exit;
}

$sql = "
SELECT
    m.id,   
    m.created_at,
    m.movement_type,
    m.delta,
    m.reason,
    m.created_by,

    o.id AS order_id,
    o.order_type,
    o.project_id,
    pr.name AS project_name,
    o.distribution_id,

    d.description AS distribution_desc

FROM inventory_movements m
LEFT JOIN inv_order_items oi ON oi.id = m.inv_order_item_id
LEFT JOIN inv_orders o ON o.id = oi.order_id
LEFT JOIN NewProjects pr ON pr.id = o.project_id
LEFT JOIN Distributions d ON d.id = o.distribution_id

WHERE m.product_id = ?
ORDER BY m.created_at DESC
";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $product_id);
$stmt->execute();

$res = $stmt->get_result();
$rows = [];

while ($row = $res->fetch_assoc()) {
    $rows[] = $row;
}

echo json_encode([
    'success' => true,
    'product_id' => (int)$product_id,
    'movements' => $rows
]);
