<?php
header('Content-Type: application/json');
error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once 'cors.php';
require_once 'db_connection.php';

// -------------------------
// Input payload
// -------------------------
$data = json_decode(file_get_contents('php://input'), true);

$task_id          = intval($data['task_id'] ?? 0);
$template_id      = intval($data['template_id'] ?? 0);
$description      = trim($data['description'] ?? '');
$status           = $data['status'] ?? 'Not Started';
$start_date       = $data['start_date'] ?? null;
$due_date         = $data['due_date'] ?? null;
$assigned_to_user = intval($data['assigned_to_user_id'] ?? 0);

if (!$task_id || !$template_id) {
    http_response_code(400);
    echo json_encode(["error" => "Task ID and template are required"]);
    exit();
}

// -------------------------
// Determine progress
// -------------------------
$current_progress_percent = null;
if (strtolower($status) === "completed") {
    $current_progress_percent = 100;
}

// -------------------------
// Update task
// -------------------------
if ($current_progress_percent !== null) {
    $stmt = $conn->prepare("
        UPDATE Tasks
        SET template_id = ?, description = ?, status = ?, start_date = ?, due_date = ?, 
            assigned_to_user_id = ?, current_progress_percent = ?
        WHERE id = ?
    ");
    $stmt->bind_param(
        "issssiii",
        $template_id,
        $description,
        $status,
        $start_date,
        $due_date,
        $assigned_to_user,
        $current_progress_percent,
        $task_id
    );
} else {
    $stmt = $conn->prepare("
        UPDATE Tasks
        SET template_id = ?, description = ?, status = ?, start_date = ?, due_date = ?, 
            assigned_to_user_id = ?
        WHERE id = ?
    ");
    $stmt->bind_param(
        "issssii",
        $template_id,
        $description,
        $status,
        $start_date,
        $due_date,
        $assigned_to_user,
        $task_id
    );
}


if ($stmt->execute()) {
    $stmt->close();

    // Fetch template name and assigned username for updated task
    $stmt2 = $conn->prepare("
        SELECT t.name AS template_name, u.username AS assigned_to_username
        FROM TaskTemplates t
        LEFT JOIN Users u ON u.id = ?
        WHERE t.id = ?
    ");
    $stmt2->bind_param("ii", $assigned_to_user, $template_id);
    $stmt2->execute();
    $res2 = $stmt2->get_result()->fetch_assoc();
    $template_name = $res2['template_name'] ?? "";
    $assigned_to_username = $res2['assigned_to_username'] ?? "";

    echo json_encode([
        "success" => true,
        "task" => [
            "id" => $task_id,
            "template_name" => $template_name,
            "description" => $description,
            "status" => $status,
            "start_date" => $start_date,
            "due_date" => $due_date,
            "assigned_to_user_id" => $assigned_to_user,
            "assigned_to_username" => $assigned_to_username,
            "subtasks" => []
        ]
    ]);
} else {
    http_response_code(500);
    echo json_encode(["error" => "Failed to update task", "debug" => $stmt->error]);
}

$conn->close();
