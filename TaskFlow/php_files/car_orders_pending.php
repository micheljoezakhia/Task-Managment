<?php
require_once 'cors.php';
require_once 'db_connection.php';
header("Content-Type: application/json");

$sql = "
  SELECT o.id, o.car_id, c.name AS car_name, o.start_date, o.end_date,
         o.project, o.username, o.driver_id, u.username AS driver_name
  FROM order_car o
  LEFT JOIN cars c ON o.car_id = c.id
  LEFT JOIN Users u ON o.driver_id = u.id
  WHERE o.status = 'Pending'
  ORDER BY o.start_date ASC
";

$result = $conn->query($sql);
$rows = [];
if ($result) {
  while ($r = $result->fetch_assoc()) {
    $rows[] = $r;
  }
}
echo json_encode(["status" => "success", "rows" => $rows]);
$conn->close();
