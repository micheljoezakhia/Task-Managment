<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');
error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

function json_ok($d = [])         { echo json_encode(["success" => true]  + $d); exit; }
function json_error($m, $c = 400) { http_response_code($c); echo json_encode(["success" => false, "message" => $m]); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

// Any authenticated user can list attachments
$userId = (int)($_SERVER['HTTP_X_USER_ID'] ?? 0);
if ($userId <= 0) json_error("Unauthorized: missing X-User-Id", 401);

$project_id = (int)($_GET['project_id'] ?? 0);
if ($project_id <= 0) json_error("Invalid project ID");

$stmt = $conn->prepare("
    SELECT
        pa.id,
        pa.project_id,
        pa.attachment,
        pa.original_filename,
        pa.link,
        pa.uploaded_by,
        pa.uploaded_at,
        u.username AS uploaded_by_username
    FROM ProjectAttachments pa
    LEFT JOIN Users u ON u.id = pa.uploaded_by
    WHERE pa.project_id = ?
    ORDER BY pa.uploaded_at DESC, pa.id DESC
");

if (!$stmt) json_error("SQL prepare failed: " . $conn->error, 500);

$stmt->bind_param("i", $project_id);
$stmt->execute();
$result = $stmt->get_result();

$attachments = [];
while ($row = $result->fetch_assoc()) {
    $attachments[] = $row;
}
$stmt->close();

json_ok(["attachments" => $attachments]);