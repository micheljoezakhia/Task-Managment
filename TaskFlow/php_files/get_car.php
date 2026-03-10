<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Validate car_id
if (!isset($_GET['car_id'])) {
    http_response_code(400);
    header('Content-Type: application/json');
    echo json_encode(["error" => "Missing car_id parameter"]);
    exit();
}

$carId = intval($_GET['car_id']);

// Fetch single car (now includes vehicle_type)
$query = "SELECT id, name, brand, type, year, number, vehicle_type FROM cars WHERE id = ?";
$stmt = $conn->prepare($query);
if (!$stmt) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(["error" => "Prepare failed: " . $conn->error]);
    exit();
}

$stmt->bind_param('i', $carId);
$stmt->execute();

$result = $stmt->get_result();
if ($result->num_rows === 0) {
    http_response_code(404);
    header('Content-Type: application/json');
    echo json_encode(["error" => "Car not found"]);
    exit();
}

$car = $result->fetch_assoc();

// --- Normalize vehicle_type (robust against stray spaces/underscores/mixed case) ---
$raw = isset($car['vehicle_type']) ? $car['vehicle_type'] : '';
$norm = strtoupper(trim($raw));
$norm = str_replace('_', '-', $norm);    // allow FIVE_SEATER → FIVE-SEATER
$norm = preg_replace('/\s+/', ' ', $norm); // collapse spaces

$car['vehicle_type_norm'] = $norm;

// Return JSON
header('Content-Type: application/json');
echo json_encode($car);

$stmt->close();
$conn->close();
