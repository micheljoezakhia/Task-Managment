<?php
include_once 'cors.php';
include_once 'db_connection.php';

header("Content-Type: application/json");

$data = json_decode(file_get_contents("php://input"), true);

// Check for required fields including activity_id
if (!isset($data['activity_id'], $data['name'], $data['severity'], $data['likelihood'], $data['control_measures'])) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields."]);
    exit;
}

$activity_id = (int)$data['activity_id'];
$name = $data['name'];
$severity = (int)$data['severity'];
$likelihood = (int)$data['likelihood'];
$control_measures = $data['control_measures'];

// Validate severity and likelihood range
if ($severity < 1 || $severity > 5 || $likelihood < 1 || $likelihood > 5) {
    http_response_code(400);
    echo json_encode(["error" => "Severity and Likelihood must be between 1 and 5."]);
    exit;
}

// Prepare statement with activity_id included
$stmt = $conn->prepare("INSERT INTO hazards (activity_id, name, severity, likelihood, control_measures) VALUES (?, ?, ?, ?, ?)");
$stmt->bind_param("isdds", $activity_id, $name, $severity, $likelihood, $control_measures);

if ($stmt->execute()) {
    echo json_encode(["success" => true, "message" => "Hazard added successfully."]);
} else {
    http_response_code(500);
    echo json_encode(["error" => "Failed to insert hazard: " . $stmt->error]);
}

$stmt->close();
$conn->close();
