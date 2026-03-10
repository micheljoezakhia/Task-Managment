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
    echo json_encode(["success" => false, "error" => $message]);
    exit;
}

/* -----------------------------
   Validate input
----------------------------- */
$userId = (int)($_GET['user_id'] ?? 0);
if ($userId <= 0) {
    json_error("user_id is required");
}

/* -----------------------------
   Fetch all items needing reconciliation
   
   Condition: effectiveIssued != quantity
     where effectiveIssued = issued_qty - returned_qty
   
   Excludes terminal statuses (CANCELLED, REJECTED)
   Only for orders owned by this user
   Only Pending orders (Completed/Cancelled orders are done)
----------------------------- */
$sql = "
SELECT
    o.id                AS order_id,
    o.order_date,
    o.order_type,
    o.status            AS order_status,

    CASE
        WHEN o.order_type = 'PROJECT'      THEN p.name
        WHEN o.order_type = 'DISTRIBUTION' THEN d_cust.name
        WHEN o.order_type = 'AFTER_SALES'  THEN a_cust.name
        ELSE NULL
    END AS target_name,

    i.id                AS item_id,
    i.product_id,
    i.quantity          AS requested,
    i.issued_qty,
    i.returned_qty,
    (i.issued_qty - i.returned_qty)  AS effective_issued,
    i.status            AS item_status,

    pr.name             AS product_name,
    pr.brand,
    pr.category

FROM inv_order_items i

JOIN inv_orders o       ON o.id = i.order_id
JOIN Products pr        ON pr.id = i.product_id

/* Order target lookups */
LEFT JOIN NewProjects np        ON np.id = o.project_id
LEFT JOIN Customers p           ON p.id = np.customer_id
LEFT JOIN Distributions d       ON d.id = o.distribution_id
LEFT JOIN Customers d_cust      ON d_cust.id = d.customer_id
LEFT JOIN AfterSales a          ON a.id = o.aftersales_id
LEFT JOIN Customers a_cust      ON a_cust.id = a.customer_id

WHERE o.user_id = ?
  AND o.status = 'Pending'
  AND i.status NOT IN ('CANCELLED', 'REJECTED')
  AND (i.issued_qty - i.returned_qty) > 0.00001
  AND ABS(i.issued_qty - i.returned_qty - i.quantity) > 0.00001

ORDER BY o.order_date DESC, o.id DESC, i.id ASC
";

$st = $conn->prepare($sql);
$st->bind_param("i", $userId);
$st->execute();
$rows = $st->get_result()->fetch_all(MYSQLI_ASSOC);
$st->close();

/* -----------------------------
   Group by order for the frontend
----------------------------- */
$grouped = [];

foreach ($rows as $row) {
    $orderId = (int)$row['order_id'];

    if (!isset($grouped[$orderId])) {
        $grouped[$orderId] = [
            'order_id'     => $orderId,
            'order_date'   => $row['order_date'],
            'order_type'   => $row['order_type'],
            'order_status' => $row['order_status'],
            'target_name'  => $row['target_name'],
            'items'        => [],
        ];
    }

    $effectiveIssued = (float)$row['effective_issued'];
    $requested       = (float)$row['requested'];
    $gap             = $requested - $effectiveIssued;

    $grouped[$orderId]['items'][] = [
        'item_id'         => (int)$row['item_id'],
        'product_id'      => (int)$row['product_id'],
        'product_name'    => $row['product_name'],
        'brand'           => $row['brand'],
        'category'        => $row['category'],
        'requested'       => $requested,
        'effective_issued'=> $effectiveIssued,
        'issued_qty'      => (float)$row['issued_qty'],
        'returned_qty'    => (float)$row['returned_qty'],
        'gap'             => $gap,                        // positive = under-issued, negative = over-issued
        'needs_increase'  => ($gap < -0.00001),           // over-issued: must increase requested
        'needs_decrease'  => ($gap > 0.00001),            // under-issued: can decrease requested
        'item_status'     => $row['item_status'],
        'min_allowed'     => $effectiveIssued,            // floor for the input
    ];
}

/* Re-index to a plain array */
$orders = array_values($grouped);

json_ok([
    "orders" => $orders,
    "total_items" => count($rows),
]);