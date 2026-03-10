<?php
// delete_subtask.php
header('Content-Type: application/json');
session_start();


require_once 'cors.php';
require_once 'db_connection.php';

// Check POST data
$input = json_decode(file_get_contents('php://input'), true);
$subtask_id = isset($input['subtask_id']) ? intval($input['subtask_id']) : 0;

if (!$subtask_id) {
    echo json_encode(['success' => false, 'error' => 'Invalid subtask ID']);
    exit;
}

// Optional: check user permissions here
// Example: if (!$_SESSION['is_admin']) { ... }

// Delete subtask
$stmt = $conn->prepare("DELETE FROM Subtasks WHERE id = ?");
$stmt->bind_param("i", $subtask_id);

if ($stmt->execute()) {
    echo json_encode(['success' => true]);
} else {
    echo json_encode(['success' => false, 'error' => 'Failed to delete subtask']);
}

$stmt->close();
$conn->close();
