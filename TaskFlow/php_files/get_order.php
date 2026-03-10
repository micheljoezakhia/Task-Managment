<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_ok($data = []) {
    echo json_encode(["success" => true] + $data);
    exit;
}

function json_error($message, $code = 400) {
    http_response_code($code);
    echo json_encode([
        "success" => false,
        "error" => $message
    ]);
    exit;
}

/* -----------------------------
   Validate input
----------------------------- */
$orderId = (int)($_GET['order_id'] ?? 0);
if ($orderId <= 0) {
    json_error("order_id is required");
}

/* -----------------------------
   Fetch order header
----------------------------- */
$sql = "
SELECT 
    o.*,
    u.username,

    CASE
        WHEN o.order_type = 'PROJECT' THEN p.name
        WHEN o.order_type = 'DISTRIBUTION' THEN c_dist.name
        WHEN o.order_type = 'AFTER_SALES' THEN c_as.name
        ELSE NULL
    END AS target_name

FROM inv_orders o

LEFT JOIN Users u ON u.id = o.user_id
LEFT JOIN NewProjects p ON p.id = o.project_id
LEFT JOIN Customers c_proj ON c_proj.id = p.customer_id
LEFT JOIN Distributions d ON d.id = o.distribution_id
LEFT JOIN Customers c_dist ON c_dist.id = d.customer_id
LEFT JOIN AfterSales a ON a.id = o.aftersales_id
LEFT JOIN Customers c_as ON c_as.id = a.customer_id

WHERE o.id = ?
LIMIT 1
";

$st = $conn->prepare($sql);
$st->bind_param("i", $orderId);
$st->execute();
$header = $st->get_result()->fetch_assoc();
$st->close();

if (!$header) {
    json_error("Order not found", 404);
}

/* -----------------------------
   Fetch order items
----------------------------- */
$sqlItems = "
SELECT 
    i.*,
    p.name AS product_name,
    p.brand,
    p.category,
    p.subcategory,
    p.quantity AS available,
    p.Acc_Code
FROM inv_order_items i
JOIN Products p ON p.id = i.product_id
WHERE i.order_id = ?
ORDER BY i.id ASC
";

$st2 = $conn->prepare($sqlItems);
$st2->bind_param("i", $orderId);
$st2->execute();
$items = $st2->get_result()->fetch_all(MYSQLI_ASSOC);
$st2->close();

/* -----------------------------
   Attach cable allocations
----------------------------- */
$itemIds = array_column($items, 'id');
$allocByItem = [];

if (!empty($itemIds)) {
    $placeholders = implode(',', array_fill(0, count($itemIds), '?'));
    $types = str_repeat('i', count($itemIds));

    $sqlAlloc = "
    SELECT
        a.id AS allocation_id,
        a.order_item_id,
        a.cable_piece_id,
        a.requested_m,
        a.issued_m,
        a.returned_m,
        cp.length_m AS piece_length_m,
        cp.status AS piece_status
    FROM OrderItemCableAllocations a
    JOIN CablePieces cp ON cp.id = a.cable_piece_id
    WHERE a.order_item_id IN ($placeholders)
    ORDER BY a.order_item_id ASC, a.id ASC
    ";

    $st3 = $conn->prepare($sqlAlloc);
    $st3->bind_param($types, ...$itemIds);
    $st3->execute();
    $res = $st3->get_result();

    while ($row = $res->fetch_assoc()) {
        $oid = (int)$row['order_item_id'];
        $allocByItem[$oid][] = [
            "allocation_id"   => (int)$row['allocation_id'],
            "cable_piece_id"  => (int)$row['cable_piece_id'],
            "requested_m"     => (float)$row['requested_m'],
            "issued_m"        => (float)$row['issued_m'],
            "returned_m"      => (float)$row['returned_m'],
            "piece_length_m"  => (float)$row['piece_length_m'],
            "piece_status"    => $row['piece_status'],
        ];
    }
    $st3->close();
}

/* -----------------------------
   Normalize items
----------------------------- */
foreach ($items as &$item) {
    $allocs = $allocByItem[$item['id']] ?? [];
    $isCable = (!empty($allocs) || $item['brand'] === 'CableCuts');

    $item['is_cable'] = $isCable;
    $item['cable_allocations'] = $allocs;

    if ($isCable) {
        // Force decimal semantics for CableCuts
        $item['quantity']     = (float)$item['quantity'];
        $item['issued_qty']   = (float)$item['issued_qty'];
        $item['returned_qty'] = (float)$item['returned_qty'];
        $item['available']    = (float)$item['available'];
    }
}
unset($item);

/* -----------------------------
   Response
----------------------------- */
json_ok([
    "order" => $header,
    "items" => $items
]);
