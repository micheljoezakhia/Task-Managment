<?php
require_once 'cors.php';
require_once 'db_connection.php';

error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

$id = (int)($_GET['id'] ?? 0);
if ($id <= 0) { http_response_code(400); echo "Invalid attachment ID"; exit; }

$UPLOAD_DIR = dirname(__DIR__) . '/uploads/projects/';

$stmt = $conn->prepare(
    "SELECT id, project_id, attachment, original_filename, link FROM ProjectAttachments WHERE id = ?"
);
$stmt->bind_param("i", $id);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$row) { http_response_code(404); echo "Attachment not found"; exit; }

// ── Link → redirect ───────────────────────────────────────────────────────────
if (!empty($row['link']) && empty($row['attachment'])) {
    header("Location: " . $row['link'], true, 302);
    exit;
}

// ── File → serve ──────────────────────────────────────────────────────────────
$safeFilename    = $row['attachment'];
$originalName    = $row['original_filename'] ?: $safeFilename; // fallback for old rows
$filePath        = $UPLOAD_DIR . $safeFilename;

if (!$safeFilename || !is_file($filePath)) {
    http_response_code(404);
    echo "File not found on server";
    exit;
}

$ext  = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
$mime = function_exists('mime_content_type') ? mime_content_type($filePath) : 'application/octet-stream';

// Inline for browser-viewable types; force-download for everything else
$inlineTypes = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'txt'];
$disposition  = in_array($ext, $inlineTypes, true) ? 'inline' : 'attachment';

// Sanitise display name for the Content-Disposition header
$safeDisplayName = preg_replace('/[^\w\-. ]/', '_', $originalName);

header('Content-Type: '        . $mime);
header('Content-Length: '      . filesize($filePath));
header('Content-Disposition: ' . $disposition . '; filename="' . $safeDisplayName . '"');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, max-age=3600');

readfile($filePath);
exit;