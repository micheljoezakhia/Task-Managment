<?php
require_once 'cors.php';
require_once 'db_connection.php';

error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

$id = (int)($_GET['id'] ?? 0);
if ($id <= 0) { http_response_code(400); exit("Invalid distribution ID"); }

$UPLOAD_DIR = dirname(__DIR__) . '/uploads/distributions/';

$stmt = $conn->prepare(
    "SELECT id, attachment_path, original_filename FROM Distributions WHERE id = ?"
);
$stmt->bind_param("i", $id);
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$row || empty($row['attachment_path'])) {
    http_response_code(404);
    exit("No attachment found for this distribution");
}

$attachmentPath = $row['attachment_path'];

// ── OLD FORMAT: full public path → redirect ───────────────────────────────────
// e.g. "/public/uploads/distributions/42/attachment.pdf"
if (str_starts_with($attachmentPath, '/public/') || str_starts_with($attachmentPath, '/uploads/')) {
    $baseUrl = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' ? 'https' : 'http')
             . '://' . $_SERVER['HTTP_HOST'];
    header("Location: " . $baseUrl . $attachmentPath, true, 302);
    exit;
}

// ── NEW FORMAT: safe filename → serve through PHP ─────────────────────────────
$filePath    = $UPLOAD_DIR . $attachmentPath;
$displayName = $row['original_filename'] ?: $attachmentPath; // friendly name for download

if (!is_file($filePath)) {
    http_response_code(404);
    exit("File not found on server");
}

$ext  = strtolower(pathinfo($displayName, PATHINFO_EXTENSION));
$mime = function_exists('mime_content_type') ? mime_content_type($filePath) : 'application/octet-stream';

// Inline for viewable types, force-download for everything else
$inlineTypes = ['pdf', 'png', 'jpg', 'jpeg', 'gif', 'txt'];
$disposition  = in_array($ext, $inlineTypes, true) ? 'inline' : 'attachment';

$safeDisplay = preg_replace('/[^\w\-. ]/', '_', $displayName);

header('Content-Type: '        . $mime);
header('Content-Length: '      . filesize($filePath));
header('Content-Disposition: ' . $disposition . '; filename="' . $safeDisplay . '"');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, max-age=3600');

readfile($filePath);
exit;