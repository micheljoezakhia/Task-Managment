<?php
require_once 'cors.php';
require_once 'db_connection.php';

$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;
if (!$userId) {
    http_response_code(401);
    exit;
}

$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
if ($id <= 0) {
    http_response_code(400);
    exit;
}

$stmt = $conn->prepare("
    SELECT filepath, filename
    FROM SubtaskFiles
    WHERE id = ?
");
$stmt->bind_param("i", $id);
$stmt->execute();
$stmt->bind_result($filepath, $filename);

if (!$stmt->fetch()) {
    http_response_code(404);
    exit;
}
$stmt->close();

$fullPath = __DIR__ . '/' . $filepath;
if (!file_exists($fullPath)) {
    http_response_code(404);
    exit;
}

header('Content-Type: application/octet-stream');
header('Content-Disposition: inline; filename="' . basename($filename) . '"');
header('Content-Length: ' . filesize($fullPath));
readfile($fullPath);
exit;
