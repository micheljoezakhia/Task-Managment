<?php
header('Content-Type: application/json');
error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once 'cors.php';
require_once 'db_connection.php';

// -------------------------
// Auth headers
// -------------------------
$user_id   = $_SERVER['HTTP_X_USER_ID'] ?? null;
$user_role = $_SERVER['HTTP_X_USER_ROLE'] ?? "user";

if (!$user_id) {
    http_response_code(401);
    echo json_encode(["error" => "Missing auth headers"]);
    exit();
}

// -------------------------
// Input payload
// -------------------------
$data = json_decode(file_get_contents('php://input'), true);
$task_id = intval($data['task_id'] ?? 0);

if (!$task_id) {
    http_response_code(400);
    echo json_encode(["error" => "Task ID is required"]);
    exit();
}

// -------------------------
// Fetch existing task and team via template
// -------------------------
$stmt = $conn->prepare("
    SELECT t.project_id, t.template_id, t.created_by_user_id, tt.team_id
    FROM Tasks t
    INNER JOIN TaskTemplates tt ON t.template_id = tt.id
    WHERE t.id = ?
");
$stmt->bind_param("i", $task_id);
$stmt->execute();
$task = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$task) {
    http_response_code(404);
    echo json_encode(["error" => "Task not found"]);
    exit();
}


// -------------------------
// Delete task
// -------------------------
$stmt = $conn->prepare("DELETE FROM Tasks WHERE id = ?");
$stmt->bind_param("i", $task_id);

if ($stmt->execute()) {
    $stmt->close();
    echo json_encode(["success" => true, "task_id" => $task_id]);
} else {
    http_response_code(500);
    echo json_encode(["error" => "Failed to delete task", "debug" => $stmt->error]);
}

$conn->close();
