<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

$today = date("Y-m-d");

$isAdmin  = isset($_GET['isAdmin']) && $_GET['isAdmin'] === "1";
$username = $_GET['username'] ?? "";

/* ======================================================
   BASE QUERY
====================================================== */
$sql = "
SELECT
    ioi.id                    AS item_id,
    io.id                     AS order_id,
    p.name                    AS product_name,
    ioi.quantity,
    ioi.status,
    TIME(io.order_date)       AS order_time,
    u.username,
    COALESCE(np.name, '-')    AS project_name
FROM inv_order_items ioi
JOIN inv_orders io       ON io.id = ioi.order_id
JOIN Products p          ON p.id = ioi.product_id
JOIN Users u             ON u.id = io.user_id
LEFT JOIN NewProjects np ON np.id = io.project_id
WHERE DATE(io.order_date) = ?
";

/* ======================================================
   ACCESS CONTROL
====================================================== */
$params = [$today];
$types  = "s";

if (!$isAdmin) {
    $sql .= " AND u.username = ?";
    $params[] = $username;
    $types   .= "s";
}

$sql .= " ORDER BY io.order_date DESC, ioi.id DESC";

/* ======================================================
   EXECUTION
====================================================== */
$stmt = $conn->prepare($sql);
$stmt->bind_param($types, ...$params);
$stmt->execute();

$result = $stmt->get_result();
$data = [];

while ($row = $result->fetch_assoc()) {
    $data[] = $row;
}

echo json_encode($data);

$stmt->close();
$conn->close();
