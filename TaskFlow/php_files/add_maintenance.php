<?php
include_once 'cors.php';
include_once 'db_connection.php';

// Read JSON input
$data = json_decode(file_get_contents("php://input"));

// Extract fields
$car_id = isset($data->car_id) ? intval($data->car_id) : null;
$category_id = isset($data->category_id) ? intval($data->category_id) : null;
$quantity = isset($data->quantity) ? intval($data->quantity) : 1;
$amount_paid = isset($data->amount_paid) ? floatval($data->amount_paid) : null;
$mileage = isset($data->mileage) ? (is_null($data->mileage) ? null : intval($data->mileage)) : null;
$maintenance_date = $data->maintenance_date ?? null;
$notes = $data->notes ?? "";

// Validate
if (!$car_id || !$category_id || $amount_paid === null || !$maintenance_date) {
    echo json_encode([
        "success" => false,
        "error" => "Missing required fields (car_id, category_id, amount_paid, maintenance_date)",
        "received" => $data
    ]);
    exit;
}

// Always prepare with the same number of placeholders
$stmt = $conn->prepare("
    INSERT INTO car_maintenance
    (car_id, category_id, quantity, amount_paid, mileage, maintenance_date, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
");

if ($mileage === null) {
    // Bind null as a parameter
    $stmt->bind_param(
        "iiidiss",
        $car_id,
        $category_id,
        $quantity,
        $amount_paid,
        $mileage, // this will be null
        $maintenance_date,
        $notes
    );
} else {
    $stmt->bind_param(
        "iiidiss",
        $car_id,
        $category_id,
        $quantity,
        $amount_paid,
        $mileage,
        $maintenance_date,
        $notes
    );
}

if ($stmt->execute()) {
    echo json_encode(["success" => true]);
} else {
    echo json_encode([
        "success" => false,
        "error" => $stmt->error
    ]);
}

$stmt->close();
$conn->close();
?>
