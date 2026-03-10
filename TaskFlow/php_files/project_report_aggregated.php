<?php
require_once 'db_connection.php';
require_once 'cors.php';

header('Content-Type: application/json');

function json_ok($data = []) {
    echo json_encode(["success" => true, ...$data]);
    exit;
}

function json_fail($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "error" => $msg]);
    exit;
}

$project_id = (int)($_GET['project_id'] ?? 0);
if ($project_id <= 0) json_fail("Invalid or missing project_id");

$sql = "
    SELECT
        oi.product_id,
        p.name        AS product_name,
        p.Acc_Code,
        p.brand,
        p.category,
        p.subcategory,

        MIN(o.order_date) AS first_order_date,
        MAX(o.order_date) AS last_order_date,

        SUM(oi.quantity)     AS total_ordered,
        SUM(oi.issued_qty)   AS total_issued,
        SUM(oi.returned_qty) AS total_returned

    FROM inv_order_items oi
    INNER JOIN inv_orders o ON o.id = oi.order_id
    LEFT JOIN AfterSales a  ON o.aftersales_id = a.id
    INNER JOIN Products p   ON p.id = oi.product_id
    WHERE COALESCE(o.project_id, a.project_id) = ?

    GROUP BY oi.product_id, p.name, p.Acc_Code, p.brand, p.category, p.subcategory
    ORDER BY first_order_date ASC, p.name ASC
";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $project_id);
$stmt->execute();
$rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

$items = array_map(function ($r) {
    $total_issued   = (float)($r["total_issued"]   ?? 0);
    $total_returned = (float)($r["total_returned"] ?? 0);

    return [
        "product_id"       => (int)$r["product_id"],
        "product_name"     => $r["product_name"],
        "acc_code"         => $r["Acc_Code"] ?? null,
        "brand"            => $r["brand"]       ?? "",
        "category"         => $r["category"]    ?? "",
        "subcategory"      => $r["subcategory"] ?? "",
        "first_order_date" => $r["first_order_date"],
        "last_order_date"  => $r["last_order_date"],
        "total_ordered"    => (float)($r["total_ordered"] ?? 0),
        "total_issued"     => $total_issued,
        "total_returned"   => $total_returned,
        "net_issued"       => max(0, $total_issued - $total_returned),
    ];
}, $rows);

$summary = [
    "total_products"     => count($items),
    "total_ordered_sum"  => array_sum(array_column($items, 'total_ordered')),
    "total_issued_sum"   => array_sum(array_column($items, 'total_issued')),
    "total_returned_sum" => array_sum(array_column($items, 'total_returned')),
    "net_issued_sum"     => array_sum(array_column($items, 'net_issued')),
];

json_ok([
    "project_id" => $project_id,
    "items"      => $items,
    "count"      => count($items),
    "summary"    => $summary,
]);