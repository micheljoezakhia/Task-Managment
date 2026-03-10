<?php
require_once 'cors.php';
require_once 'db_connection.php';

$taskId = $_GET['task_id'] ?? null;
$subtaskId = $_GET['subtask_id'] ?? null;

if (!$taskId && !$subtaskId) {
    http_response_code(400);
    echo json_encode(["error" => "task_id or subtask_id required"]);
    exit;
}

$sql = "SELECT dl.id, dl.user_id, u.username, dl.progress_percent, dl.comment, dl.created_at
        FROM daily_logs dl
        JOIN Users u ON dl.user_id = u.id
        WHERE " . ($subtaskId ? "dl.subtask_id = ?" : "dl.task_id = ? AND dl.subtask_id IS NULL") . "
        ORDER BY dl.created_at DESC";

$stmt = $conn->prepare($sql);
if ($subtaskId) {
    $stmt->bind_param("i", $subtaskId);
} else {
    $stmt->bind_param("i", $taskId);
}
$stmt->execute();

$result = $stmt->get_result();
$logs = [];

while ($row = $result->fetch_assoc()) {
    $logs[] = [
        'id' => $row['id'],
        'user_id' => $row['user_id'],
        'username' => $row['username'],
        'progress_percent' => $row['progress_percent'],
        'comment' => $row['comment'],
        'created_at' => $row['created_at'],
        
    ];
}

echo json_encode($logs);
$conn->close();
