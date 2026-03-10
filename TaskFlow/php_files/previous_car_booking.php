<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");
date_default_timezone_set('Asia/Beirut');
$conn->query("SET time_zone = '+03:00'");

$conditions = [];
$params = [];
$types = "";

// Optional filters (same as before)
if (!empty($_GET['car_id'])) {
    $conditions[] = "o.car_id = ?";
    $params[] = $_GET['car_id'];
    $types .= "i";
}

if (!empty($_GET['username'])) {
    $conditions[] = "o.username = ?";
    $params[] = $_GET['username'];
    $types .= "s";
}

if (!empty($_GET['start_date']) && !empty($_GET['end_date'])) {
    $conditions[] = "(o.start_date BETWEEN ? AND ? OR o.end_date BETWEEN ? AND ?)";
    $params = array_merge($params, [$_GET['start_date'], $_GET['end_date'], $_GET['start_date'], $_GET['end_date']]);
    $types .= "ssss";
}

// (Optional) allow filtering by driver_id too, if provided
if (!empty($_GET['driver_id'])) {
    $conditions[] = "o.driver_id = ?";
    $params[] = $_GET['driver_id'];
    $types .= "i";
}

$where = count($conditions) > 0 ? "WHERE " . implode(" AND ", $conditions) : "";

// Include driver via LEFT JOIN (may be NULL)
$sql = "
    SELECT 
        o.id,
        o.start_date,
        o.end_date,
        o.project,
        o.status,
        o.username,
        o.driver_id,
        u.username AS driver_username,
        c.name AS car_name,
        c.brand,
        c.type
    FROM order_car o
    JOIN cars c ON o.car_id = c.id
    LEFT JOIN Users u ON u.id = o.driver_id
    $where
    ORDER BY o.start_date DESC
";

$stmt = $conn->prepare($sql);

if ($types) {
    $stmt->bind_param($types, ...$params);
}

$stmt->execute();
$result = $stmt->get_result();

$orders = [];
while ($row = $result->fetch_assoc()) {
    // You can normalize status here if you want the 3-status model in history as well.
    // Example:
    // $s = strtolower((string)$row['status']);
    // if (in_array($s, ['approved','in progress'])) $row['status'] = 'Confirmed';
    // elseif (in_array($s, ['completed','cancelled','canceled','rejected'])) $row['status'] = 'Cancelled';
    // else $row['status'] = 'Pending';

    $orders[] = $row;
}

echo json_encode($orders);

$stmt->close();
$conn->close();
