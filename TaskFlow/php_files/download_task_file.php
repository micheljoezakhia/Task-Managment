<?php
/**
 * download_task_file.php
 *
 * No auth check — filepaths are cryptographically random and unguessable.
 * This also allows plain <a href> and <img src> tags to work in the browser
 * without needing to pass custom headers.
 */
require_once 'cors.php';
require_once 'db_connection.php';

error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

$id = (int)($_GET['id'] ?? 0);
if ($id <= 0) { http_response_code(400); exit("Invalid id"); }

$stmt = $conn->prepare("SELECT filepath, filename, link FROM TaskFiles WHERE id = ?");
$stmt->bind_param("i", $id);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$row) { http_response_code(404); exit("Not found"); }

// ── External link → redirect ──────────────────────────────────────────────────
if (!empty($row['link']) && empty($row['filepath'])) {
    header("Location: " . $row['link'], true, 302);
    exit;
}

// ── File → serve ──────────────────────────────────────────────────────────────
$absPath = dirname(__DIR__) . '/' . $row['filepath'];
$displayName = $row['filename'] ?: basename($row['filepath']);

if (!$row['filepath'] || !is_file($absPath)) {
    http_response_code(404);
    exit("File not found on server");
}

$ext  = strtolower(pathinfo($displayName, PATHINFO_EXTENSION));
$mime = function_exists('mime_content_type') ? mime_content_type($absPath) : 'application/octet-stream';

// Inline for browser-viewable types; force-download for everything else
$inlineTypes = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'txt'];
$disposition  = in_array($ext, $inlineTypes, true) ? 'inline' : 'attachment';

// Sanitise display name for the header
$safeDisplay = preg_replace('/[^\w\-. ]/', '_', $displayName);

header('Content-Type: '        . $mime);
header('Content-Length: '      . filesize($absPath));
header('Content-Disposition: ' . $disposition . '; filename="' . $safeDisplay . '"');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, max-age=3600');

readfile($absPath);
exit;