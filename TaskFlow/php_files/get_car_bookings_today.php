<?php
require_once 'cors.php';
require_once 'db_connection.php';

$today = date("Y-m-d");

$sql = "SELECT oc.id, c.name AS car_name, oc.start_date, oc.end_date, oc.username, oc.status, oc.timestamp
        FROM order_car oc
        JOIN cars c ON oc.car_id = c.id
        WHERE DATE(oc.timestamp) = ?
        ORDER BY oc.timestamp DESC";

$stmt = $conn->prepare($sql);
$stmt->bind_param("s", $today);
$stmt->execute();
$result = $stmt->get_result();

$bookings = [];
while ($row = $result->fetch_assoc()) {
    $bookings[] = $row;
}

echo json_encode($bookings);

$stmt->close();
$conn->close();
?>
