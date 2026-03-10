<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");
error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

function json_ok($d = [])         { echo json_encode(["success" => true]  + $d); exit; }
function json_error($m, $c = 400) { http_response_code($c); echo json_encode(["success" => false, "message" => $m]); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

$userId = (int)($_SERVER['HTTP_X_USER_ID'] ?? 0);
if ($userId <= 0) json_error("Unauthorized", 401);

$taskId = (int)($_GET['task_id'] ?? 0);
if ($taskId <= 0) json_error("No task_id provided");

$stmt = $conn->prepare("
    SELECT
        tf.id,
        tf.task_id,
        tf.filename,
        tf.filepath,
        tf.link,
        tf.upload_date,
        tf.uploaded_by,
        u.username AS uploaded_by_name
    FROM TaskFiles tf
    LEFT JOIN Users u ON u.id = tf.uploaded_by
    WHERE tf.task_id = ?
    ORDER BY tf.upload_date DESC, tf.id DESC
");

if (!$stmt) json_error("SQL prepare failed: " . $conn->error, 500);

$stmt->bind_param("i", $taskId);
$stmt->execute();
$result = $stmt->get_result();

$files = [];
while ($row = $result->fetch_assoc()) $files[] = $row;
$stmt->close();

json_ok(["files" => $files]);