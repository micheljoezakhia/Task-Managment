<?php
// download_attachment.php
// Usage: download_attachment.php?offer_id=123
// Streams the offer's attachment as a forced download, no auth required.

include_once 'cors.php';
include_once 'db_connection.php'; // $conn (mysqli)

// No JSON here — we're serving a file.
// Keep this endpoint public (do not include any auth redirect).

header('X-Content-Type-Options: nosniff');

$offer_id = isset($_GET['offer_id']) ? (int)$_GET['offer_id'] : 0;
if ($offer_id <= 0) {
  http_response_code(400);
  echo "Invalid request.";
  exit;
}

// Look up attachment path + title from offers_min
$stmt = $conn->prepare("
  SELECT attachment_path AS path, title
  FROM offers_min
  WHERE id = ?
");
if (!$stmt) { http_response_code(500); echo "DB error."; exit; }

$stmt->bind_param("i", $offer_id);
$stmt->execute();
$res = $stmt->get_result();
$row = $res ? $res->fetch_assoc() : null;
$stmt->close();

if (!$row || empty($row['path'])) {
  http_response_code(404);
  echo "File not found.";
  exit;
}

$relPath = $row['path'];

// Resolve absolute path safely (within /uploads)
$uploadsRoot = realpath(__DIR__ . '/uploads');
$fileAbs     = realpath(__DIR__ . '/' . $relPath);

if (!$uploadsRoot || !$fileAbs || strpos($fileAbs, $uploadsRoot) !== 0 || !is_file($fileAbs)) {
  http_response_code(404);
  echo "File not found.";
  exit;
}

// Build a nice download filename using the offer title
$downloadName = basename($fileAbs);
if (!empty($row['title'])) {
  $ext = pathinfo($downloadName, PATHINFO_EXTENSION);
  $safeBase = preg_replace('/[^A-Za-z0-9 _.-]+/', '', $row['title']);
  $safeBase = trim($safeBase) ?: 'file';
  $downloadName = $ext ? ($safeBase . '.' . $ext) : $safeBase;
}

$size = filesize($fileAbs);

// Force a download in browsers (Chrome, etc.)
header('Content-Type: application/octet-stream');
header('Content-Description: File Transfer');
header('Content-Disposition: attachment; filename="' . $downloadName . '"');
header('Content-Length: ' . $size);
header('Cache-Control: private, max-age=3600');
header('Pragma: public');

// Clear any output buffers to avoid corrupting file
while (ob_get_level()) { ob_end_clean(); }

// Stream file
$fp = fopen($fileAbs, 'rb');
if ($fp) {
  fpassthru($fp);
  fclose($fp);
  exit;
} else {
  http_response_code(500);
  echo "Unable to read file.";
  exit;
}
