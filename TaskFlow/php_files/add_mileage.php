<?php
include_once 'cors.php';
include_once 'db_connection.php';
header('Content-Type: application/json');

$data = json_decode(file_get_contents("php://input"), true);

if (!isset($data['car_id'], $data['mileage'], $data['log_date'])) {
    echo json_encode(["success" => false, "error" => "Missing required fields"]);
    exit;
}

$car_id = (int)$data['car_id'];
$mileage = (int)$data['mileage'];
$log_date = $data['log_date'];
$notes = $data['notes'] ?? null;

$stmt = $conn->prepare("INSERT INTO car_mileage (car_id, mileage, log_date, notes) VALUES (?, ?, ?, ?)");
$stmt->bind_param("iiss", $car_id, $mileage, $log_date, $notes);

if ($stmt->execute()) {
    echo json_encode(["success" => true]);
} else {
    echo json_encode(["success" => false, "error" => $stmt->error]);
}

$conn->close();
