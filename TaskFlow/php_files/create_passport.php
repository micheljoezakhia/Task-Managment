<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Stop here if preflight request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Only allow POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit();
}

// Get raw input
$data = json_decode(file_get_contents('php://input'), true);

$required_fields = ['user_id', 'passport_type', 'issue_date', 'expiry_date', 'authorized_by'];
foreach ($required_fields as $field) {
    if (empty($data[$field])) {
        http_response_code(400);
        echo json_encode(['error' => "Missing required field: $field"]);
        exit();
    }
}

// Set variables
$user_id = intval($data['user_id']);
$passport_type = $data['passport_type'];
$issue_date = $data['issue_date'];
$expiry_date = $data['expiry_date'];
$authorized_by = $data['authorized_by'];
$blood_type = isset($data['blood_type']) ? $data['blood_type'] : '';
$emergency_contact = isset($data['emergency_contact']) ? $data['emergency_contact'] : '';

// Authorizations (default to 0 if not provided)
// Authorizations (default to 0 if not provided)
$auth_fields = [
    'electrical_works', 'loto', 'vat', 'work_at_height', 'confined_space', 'lifting_ops', 'traffic_ops',
    'ppe_electrical', 'hot_work', 'driving_operating', 'ppe_mechanical', 'pressure_systems'
];
$auth_values = [];
foreach ($auth_fields as $field) {
    $auth_values[$field] = isset($data[$field]) ? intval($data[$field]) : 0;
}

// Prepare SQL
$sql = "INSERT INTO SafetyPassports 
(user_id, passport_type, issue_date, expiry_date, authorized_by, blood_type, emergency_contact,
electrical_works, loto, vat, work_at_height, confined_space, lifting_ops, traffic_ops,
ppe_electrical, hot_work, driving_operating, ppe_mechanical, pressure_systems)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";

$stmt = $conn->prepare($sql);
$stmt->bind_param(
    "issssssiiiiiiiiiiii",
    $user_id,
    $passport_type,
    $issue_date,
    $expiry_date,
    $authorized_by,
    $blood_type,
    $emergency_contact,
    $auth_values['electrical_works'],
    $auth_values['loto'],
    $auth_values['vat'],
    $auth_values['work_at_height'],
    $auth_values['confined_space'],
    $auth_values['lifting_ops'],
    $auth_values['traffic_ops'],
    $auth_values['ppe_electrical'],
    $auth_values['hot_work'],
    $auth_values['driving_operating'],
    $auth_values['ppe_mechanical'],
    $auth_values['pressure_systems']
);

if ($stmt->execute()) {
    echo json_encode(['success' => true, 'id' => $stmt->insert_id]);
} else {
    http_response_code(500);
    echo json_encode(['error' => $stmt->error]);
}

$stmt->close();
$conn->close();
