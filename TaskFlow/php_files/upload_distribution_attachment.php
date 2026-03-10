<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');
error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

function json_ok($d = [])         { echo json_encode(["success" => true]  + $d); exit; }
function json_error($m, $c = 400) { http_response_code($c); echo json_encode(["success" => false, "message" => $m]); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

// ── Auth ──────────────────────────────────────────────────────────────────────
$userId = (int)($_SERVER['HTTP_X_USER_ID'] ?? 0);
if ($userId <= 0) json_error("Unauthorized", 401);

// ── Config ────────────────────────────────────────────────────────────────────
// uploads/ now lives OUTSIDE php_files/ (sibling folder)
$UPLOAD_DIR  = dirname(__DIR__) . '/uploads/distributions/';
$MAX_BYTES   = 25 * 1024 * 1024; // raised from 10MB to match projects/tasks
$ALLOWED_EXT = ['pdf', 'png', 'jpg', 'jpeg', 'xlsx', 'xls', 'csv'];

if (!is_dir($UPLOAD_DIR)) mkdir($UPLOAD_DIR, 0755, true);

// ── Validate distribution_id ──────────────────────────────────────────────────
$distribution_id = (int)($_POST['distribution_id'] ?? 0);
if ($distribution_id <= 0) json_error("Invalid distribution_id");

// ── Validate file ─────────────────────────────────────────────────────────────
if (!isset($_FILES['file']) || (int)$_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    $phpErrors = [
        UPLOAD_ERR_INI_SIZE   => "File exceeds server size limit",
        UPLOAD_ERR_FORM_SIZE  => "File exceeds form size limit",
        UPLOAD_ERR_PARTIAL    => "File only partially uploaded",
        UPLOAD_ERR_NO_FILE    => "No file was uploaded",
        UPLOAD_ERR_NO_TMP_DIR => "Missing temporary folder",
        UPLOAD_ERR_CANT_WRITE => "Failed to write to disk",
        UPLOAD_ERR_EXTENSION  => "Blocked by server extension",
    ];
    $code = (int)($_FILES['file']['error'] ?? UPLOAD_ERR_NO_FILE);
    json_error($phpErrors[$code] ?? "Upload error code: $code");
}

$file         = $_FILES['file'];
$origName     = $file['name']     ?? '';
$tmpPath      = $file['tmp_name'] ?? '';
$size         = (int)($file['size'] ?? 0);

if (!is_uploaded_file($tmpPath)) json_error("Invalid upload source");
if ($size <= 0)                  json_error("Empty file");
if ($size > $MAX_BYTES)          json_error("File too large (max 25 MB)");

$ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
if ($ext === '' || !in_array($ext, $ALLOWED_EXT, true)) {
    json_error("File type '.$ext' not allowed. Allowed: " . implode(', ', $ALLOWED_EXT));
}

// ── Collision-proof filename ──────────────────────────────────────────────────
// Store original name separately so users see "invoice_march.pdf" not the safe name
$stamp        = date('Ymd_His');
$rand         = bin2hex(random_bytes(8));
$safeFilename = "d{$distribution_id}_u{$userId}_{$stamp}_{$rand}.{$ext}";
$destPath     = $UPLOAD_DIR . $safeFilename;

if (!move_uploaded_file($tmpPath, $destPath)) json_error("Failed to save file on server", 500);

// ── Delete old file from disk if it was a NEW-style filename ─────────────────
// (old public-path rows are left alone — they still work via the download script)
$stmt = $conn->prepare("SELECT attachment_path FROM Distributions WHERE id = ?");
$stmt->bind_param("i", $distribution_id);
$stmt->execute();
$existing = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!empty($existing['attachment_path'])) {
    $oldPath = $existing['attachment_path'];
    // Only delete if it looks like a new-style safe filename (not an old public/ path)
    if (!str_starts_with($oldPath, '/public/')) {
        $oldFile = $UPLOAD_DIR . $oldPath;
        if (is_file($oldFile)) @unlink($oldFile);
    }
}

// ── Update DB — store ONLY the safe filename (not a full path) ────────────────
$stmt = $conn->prepare(
    "UPDATE Distributions SET attachment_path = ?, original_filename = ? WHERE id = ?"
);
$stmt->bind_param("ssi", $safeFilename, $origName, $distribution_id);
if (!$stmt->execute()) {
    @unlink($destPath);
    $stmt->close();
    json_error("DB update failed: " . $conn->error, 500);
}
$stmt->close();

json_ok([
    "attachment_path"   => $safeFilename,
    "original_filename" => $origName,
]);