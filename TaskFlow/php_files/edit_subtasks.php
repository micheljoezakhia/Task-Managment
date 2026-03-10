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
$subtask_id      = intval($data['subtask_id'] ?? 0);
$template_id     = intval($data['template_id'] ?? 0);
$description     = trim($data['description'] ?? '');
$status          = $data['status'] ?? 'Not Started';
$start_date      = $data['start_date'] ?? null;
$due_date        = $data['due_date'] ?? null;
$assigned_to     = intval($data['assigned_to_user_id'] ?? $user_id);

if (!$subtask_id || !$template_id) {
    http_response_code(400);
    echo json_encode(["error" => "Subtask ID and template are required"]);
    exit();
}

// -------------------------
// Fetch existing subtask
// -------------------------
$stmt = $conn->prepare("
    SELECT s.*, t.team_id, t.created_by_user_id AS task_creator_id
    FROM Subtasks s
    JOIN Tasks t ON s.task_id = t.id
    WHERE s.id = ?
");
$stmt->bind_param("i", $subtask_id);
$stmt->execute();
$subtask = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$subtask) {
    http_response_code(404);
    echo json_encode(["error" => "Subtask not found"]);
    exit();
}

// -------------------------
// Permissions
// -------------------------
$canEdit = false;

if ($user_role === "admin") {
    $canEdit = true;
} else {
    // Assigned user or task creator can edit
    $canEdit = ($subtask['assigned_to_user_id'] == $user_id || $subtask['task_creator_id'] == $user_id);
}

if (!$canEdit) {
    http_response_code(403);
    echo json_encode(["error" => "You do not have permission to edit this subtask"]);
    exit();
}

// -------------------------
// Update subtask
// -------------------------
$stmt = $conn->prepare("
    UPDATE Subtasks
    SET template_id = ?, title = (SELECT title FROM SubtaskTemplates WHERE id = ?), description = ?, status = ?, start_date = ?, due_date = ?, assigned_to_user_id = ?
    WHERE id = ?
");
$stmt->bind_param(
    "iissssii",
    $template_id,
    $template_id,
    $description,
    $status,
    $start_date,
    $due_date,
    $assigned_to,
    $subtask_id
);

if ($stmt->execute()) {
    $stmt->close();

    // Fetch updated subtask
    $stmt2 = $conn->prepare("
        SELECT s.*, u.username AS assigned_to_username
        FROM Subtasks s
        LEFT JOIN Users u ON s.assigned_to_user_id = u.id
        WHERE s.id = ?
    ");
    $stmt2->bind_param("i", $subtask_id);
    $stmt2->execute();
    $updatedSubtask = $stmt2->get_result()->fetch_assoc();
    $stmt2->close();

    echo json_encode([
        "success" => true,
        "subtask" => $updatedSubtask
    ]);
} else {
    http_response_code(500);
    echo json_encode(["error" => "Failed to update subtask", "debug" => $stmt->error]);
}

$conn->close();
