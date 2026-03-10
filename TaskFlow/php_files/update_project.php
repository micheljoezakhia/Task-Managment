<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

$data = json_decode(file_get_contents('php://input'), true);

$projectId = $data['id'] ?? null;

if (!$projectId) {
    echo json_encode(['error' => 'Project ID is required']);
    exit;
}

// Allowed fields to update
$allowedFields = [
    'name', 'description', 'location', 'isActive', 'start_date', 'end_date',
    'Latitude', 'Longitude', 'status', 'customer_id'
];

// Build query dynamically
$setParts = [];
$values = [];

foreach ($allowedFields as $field) {
    if (isset($data[$field])) {
        $setParts[] = "$field = ?";
        $values[] = $data[$field];
    }
}

if (empty($setParts)) {
    echo json_encode(['error' => 'No valid fields to update']);
    exit;
}

$values[] = $projectId; // For WHERE clause

$sql = "UPDATE NewProjects SET " . implode(', ', $setParts) . " WHERE id = ?";

$stmt = $conn->prepare($sql);
if (!$stmt) {
    echo json_encode(['error' => $conn->error]);
    exit;
}

// Determine types for bind_param
$types = '';
foreach ($values as $val) {
    if (is_int($val)) $types .= 'i';
    elseif (is_float($val)) $types .= 'd';
    else $types .= 's';
}

$stmt->bind_param($types, ...$values);

if ($stmt->execute()) {
    echo json_encode(['success' => true]);
} else {
    echo json_encode(['error' => $stmt->error]);
}
