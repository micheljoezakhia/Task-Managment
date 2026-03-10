<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Validate task_id
if (!isset($_GET['task_id']) || !is_numeric($_GET['task_id'])) {
    http_response_code(400);
    echo json_encode(["error" => "task_id is required and must be numeric."]);
    exit();
}

$task_id = intval($_GET['task_id']);

// Get the task's template_id from Tasks table
$stmt = $conn->prepare("SELECT template_id FROM Tasks WHERE id = ?");
$stmt->bind_param("i", $task_id);
$stmt->execute();
$result = $stmt->get_result();
$task = $result->fetch_assoc();

if (!$task || !$task['template_id']) {
    http_response_code(404);
    echo json_encode(["error" => "No template_id found for this task."]);
    exit();
}

$template_id = intval($task['template_id']);

// Now fetch subtask templates for that task template
$stmt = $conn->prepare("SELECT id, title, description FROM SubtaskTemplates WHERE task_template_id = ?");
$stmt->bind_param("i", $template_id);
$stmt->execute();
$result = $stmt->get_result();
$templates = $result->fetch_all(MYSQLI_ASSOC);

echo json_encode([
  "success" => true,
  "templates" => $templates
]);


$stmt->close();
$conn->close();
?>
