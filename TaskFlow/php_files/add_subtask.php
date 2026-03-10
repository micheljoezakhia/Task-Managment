<?php
header('Content-Type: application/json');
error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once 'cors.php';
require_once 'db_connection.php';

// -------------------------
// Auth headers
// -------------------------
$headers = getallheaders();
$user_id   = $headers['X-User-Id'] ?? null;
$user_role = $headers['X-User-Role'] ?? "user";

if (!$user_id) {
    http_response_code(401);
    echo json_encode(["error" => "Missing auth headers"]);
    exit();
}

// -------------------------
// Input payload
// -------------------------
$data = json_decode(file_get_contents('php://input'), true);
$task_id     = intval($data['task_id'] ?? 0);
$template_id = intval($data['template_id'] ?? 0); // selected template
$description = trim($data['description'] ?? '');
$status      = $data['status'] ?? 'Not Started';
$assigned_to = intval($data['assigned_to_user_id'] ?? $user_id);
$start_date  = $data['start_date'] ?? null;
$due_date    = $data['due_date'] ?? null;

if (!$task_id) {
    http_response_code(400);
    echo json_encode(["error" => "Task ID is required"]);
    exit();
}

// -------------------------
// Fetch task
// -------------------------
$stmt = $conn->prepare("SELECT project_id, template_id, created_by_user_id FROM Tasks WHERE id = ?");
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
// Set start_date to today
// -------------------------
$start_date = date('Y-m-d');  // today
$due_date   = $data['due_date'] ?? null;  // keep whatever is sent or null

// -------------------------
// Insert subtask
// -------------------------
$stmt = $conn->prepare("
    INSERT INTO Subtasks
    (task_id, template_id, title, description, status, assigned_to_user_id, created_by_user_id, start_date, due_date)
    VALUES (?, ?, (SELECT title FROM SubtaskTemplates WHERE id = ?), ?, ?, ?, ?, ?, ?)
");
$stmt->bind_param(
    "iiissiiss",
    $task_id,
    $template_id,
    $template_id,
    $description,
    $status,
    $assigned_to,
    $user_id,
    $start_date,
    $due_date
);


if ($stmt->execute()) {
    $subtask_id = $stmt->insert_id;
    $stmt->close();

    // Fetch inserted subtask with assigned user name
    $stmt2 = $conn->prepare("
        SELECT s.*, u.username AS assigned_to_username
        FROM Subtasks s
        LEFT JOIN Users u ON s.assigned_to_user_id = u.id
        WHERE s.id = ?
    ");
    $stmt2->bind_param("i", $subtask_id);
    $stmt2->execute();
    $subtask = $stmt2->get_result()->fetch_assoc();
    $stmt2->close();

    echo json_encode([
        "success" => true,
        "subtask" => $subtask
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        "error" => "Failed to add subtask",
        "debug" => $stmt->error
    ]);
}

$conn->close();
