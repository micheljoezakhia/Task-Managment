<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Only allow POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit();
}

// Get raw input
$data = json_decode(file_get_contents('php://input'), true);

if (empty($data['user_id']) || empty($data['training_id'])) {
    http_response_code(400);
    echo json_encode(['error' => 'Missing user_id or training_id']);
    exit();
}

$user_id = intval($data['user_id']);
$training_id = intval($data['training_id']);
$date_completed = isset($data['date_completed']) ? $data['date_completed'] : date('Y-m-d');

// New: optional attachment
$attachment = isset($data['attachment']) ? $data['attachment'] : null;

$sql = "INSERT INTO UserTrainings (user_id, training_id, date_completed, attachment) VALUES (?, ?, ?, ?)";
$stmt = $conn->prepare($sql);
$stmt->bind_param("iiss", $user_id, $training_id, $date_completed, $attachment);

if ($stmt->execute()) {
    echo json_encode(['success' => true, 'id' => $stmt->insert_id]);
} else {
    http_response_code(500);
    echo json_encode(['error' => $stmt->error]);
}

$stmt->close();
$conn->close();
?>
