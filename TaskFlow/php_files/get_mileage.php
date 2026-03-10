<?php
require_once 'cors.php';
require_once 'db_connection.php';
// Read car_id from GET parameters
$car_id = $_GET["car_id"] ?? null;

if ($car_id === null) {
    echo json_encode(["success" => false, "error" => "Missing car_id parameter"]);
    exit;
}

// Prepare and execute
$stmt = $conn->prepare("SELECT * FROM car_mileage WHERE car_id = ? ORDER BY log_date DESC");
$stmt->bind_param("i", $car_id);
$stmt->execute();

$result = $stmt->get_result();

$rows = [];
while ($row = $result->fetch_assoc()) {
    $rows[] = $row;
}

// Return JSON array
echo json_encode($rows);
?>
