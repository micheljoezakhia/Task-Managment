<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

$user_id = $_GET['user_id'] ?? null;
if (!$user_id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing user_id"]);
    exit;
}

$stmt = $conn->prepare("
  SELECT
    id,
    user_id,
    message,
    link,
    is_read,
    created_at,
    type,
    project_id,
    team_id,
    task_id,
    metadata
  FROM Notifications
  WHERE user_id = ? AND is_read = 0
  ORDER BY created_at DESC
  LIMIT 200
");
$stmt->bind_param("i", $user_id);
$stmt->execute();
$result = $stmt->get_result();

$notifications = [];
while ($row = $result->fetch_assoc()) {
    // Cast numeric/boolean types for the frontend (helps TypeScript too)
    $row['id']         = (int)$row['id'];
    $row['user_id']    = (int)$row['user_id'];
    $row['is_read']    = (int)$row['is_read'];
    $row['project_id'] = isset($row['project_id']) ? (int)$row['project_id'] : null;
    $row['team_id']    = isset($row['team_id']) ? (int)$row['team_id'] : null;
    $row['task_id']    = isset($row['task_id']) ? (int)$row['task_id'] : null;
    // Decode metadata JSON if present
    if (!empty($row['metadata'])) {
        $decoded = json_decode($row['metadata'], true);
        $row['metadata'] = is_array($decoded) ? $decoded : null;
    } else {
        $row['metadata'] = null;
    }
    $notifications[] = $row;
}

// Clear any previous output buffers to avoid output corruption
if (ob_get_length()) { ob_end_clean(); }

echo json_encode(["notifications" => $notifications]);

$stmt->close();
$conn->close();
