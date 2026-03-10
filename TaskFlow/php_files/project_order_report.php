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

$sqlOrders = "
    SELECT
        o.id          AS order_id,
        o.order_date,
        o.status      AS order_status,
        u.username    AS ordered_by
    FROM inv_orders o
    INNER JOIN Users u ON u.id = o.user_id
    LEFT JOIN AfterSales a ON o.aftersales_id = a.id
    WHERE COALESCE(o.project_id, a.project_id) = ?
    ORDER BY o.order_date DESC
";

$stmtOrders = $conn->prepare($sqlOrders);
$stmtOrders->bind_param("i", $project_id);
$stmtOrders->execute();
$orders = $stmtOrders->get_result()->fetch_all(MYSQLI_ASSOC);
$stmtOrders->close();

$sqlItems = "
    SELECT
        oi.id          AS order_item_id,
        oi.product_id,
        p.name         AS product_name,
        p.brand,
        p.Acc_Code,

        oi.quantity    AS requested,
        oi.issued_qty  AS issued,
        oi.returned_qty AS returned,
        oi.status      AS item_status

    FROM inv_order_items oi
    INNER JOIN Products p ON p.id = oi.product_id
    WHERE oi.order_id = ?
    ORDER BY oi.id ASC
";

$stmtItems = $conn->prepare($sqlItems);

foreach ($orders as &$order) {
    $orderId = (int)$order['order_id'];

    $stmtItems->bind_param("i", $orderId);
    $stmtItems->execute();
    $items = $stmtItems->get_result()->fetch_all(MYSQLI_ASSOC);

    foreach ($items as &$item) {
        $item['order_item_id'] = (int)$item['order_item_id'];
        $item['product_id']    = (int)$item['product_id'];
        $item['requested']     = (float)$item['requested'];
        $item['issued']        = (float)$item['issued'];
        $item['returned']      = (float)$item['returned'];
        $item['acc_code']      = $item['Acc_Code'] ?? null;
        unset($item['Acc_Code']); // normalise key to lowercase

        $item['net_issued'] = max(0, $item['issued'] - $item['returned']);
        $item['is_cable']   = (($item['brand'] ?? '') === 'CableCuts');

        if ($item['is_cable']) {
            $stCable = $conn->prepare("
                SELECT
                    a.id            AS allocation_id,
                    a.cable_piece_id,
                    a.issued_m,
                    a.returned_m,
                    cp.length_m     AS piece_length,
                    cp.status       AS piece_status
                FROM OrderItemCableAllocations a
                LEFT JOIN CablePieces cp ON cp.id = a.cable_piece_id
                WHERE a.order_item_id = ?
                  AND a.issued_m > a.returned_m
                ORDER BY a.id ASC
            ");
            $stCable->bind_param("i", $item['order_item_id']);
            $stCable->execute();
            $allocations = $stCable->get_result()->fetch_all(MYSQLI_ASSOC);
            $stCable->close();

            $item['cable_allocations'] = array_map(fn($a) => [
                'allocation_id'    => (int)$a['allocation_id'],
                'cable_piece_id'   => (int)$a['cable_piece_id'],
                'issued_m'         => (float)$a['issued_m'],
                'returned_m'       => (float)$a['returned_m'],
                'max_returnable_m' => (float)$a['issued_m'] - (float)$a['returned_m'],
                'piece_length'     => (float)($a['piece_length'] ?? 0),
                'piece_status'     => $a['piece_status'] ?? 'UNKNOWN',
            ], $allocations);
        } else {
            $item['cable_allocations'] = null;
        }
    }
    unset($item);

    $order['items']      = $items;
    $order['item_count'] = count($items);
}
unset($order);

$stmtItems->close();

json_ok([
    "project_id"  => $project_id,
    "orders"      => array_map(fn($o) => [
        "order_id"     => (int)$o["order_id"],
        "order_date"   => $o["order_date"],
        "order_status" => $o["order_status"],
        "ordered_by"   => $o["ordered_by"],
        "item_count"   => (int)$o["item_count"],
        "items"        => $o["items"],
    ], $orders),
    "order_count" => count($orders),
]);