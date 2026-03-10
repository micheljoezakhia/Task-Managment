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
$userId  = (int)($_SERVER['HTTP_X_USER_ID']   ?? 0);
$role    = strtolower(trim($_SERVER['HTTP_X_USER_ROLE'] ?? ''));
if ($userId <= 0) json_error("Unauthorized: missing X-User-Id", 401);
$isAdmin = ($role === 'admin');

// ── Config ────────────────────────────────────────────────────────────────────
$UPLOAD_DIR = dirname(__DIR__) . '/uploads/projects/';
$MAX_BYTES   = 25 * 1024 * 1024;
$ALLOWED_EXT = ['pdf','doc','docx','xls','xlsx','csv','png','jpg','jpeg','gif','txt','zip','rar'];

if (!is_dir($UPLOAD_DIR)) mkdir($UPLOAD_DIR, 0755, true);

/* ==========================
   Helper: fetch a full row
========================== */
function fetchRow($conn, $id) {
    $stmt = $conn->prepare("
        SELECT pa.id, pa.project_id, pa.attachment, pa.original_filename, pa.link,
               pa.uploaded_by, pa.uploaded_at, u.username AS uploaded_by_username
        FROM ProjectAttachments pa
        LEFT JOIN Users u ON u.id = pa.uploaded_by
        WHERE pa.id = ?
    ");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row;
}

/* ==========================
   DELETE
========================== */
if (isset($_POST['delete_id'])) {
    $deleteId = (int)$_POST['delete_id'];
    if ($deleteId <= 0) json_error("Invalid attachment ID");

    $stmt = $conn->prepare(
        "SELECT id, attachment, uploaded_by FROM ProjectAttachments WHERE id = ?"
    );
    $stmt->bind_param("i", $deleteId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row)                                               json_error("Attachment not found", 404);
    if (!$isAdmin && (int)$row['uploaded_by'] !== $userId)  json_error("Forbidden", 403);

    if (!empty($row['attachment'])) {
        $filePath = $UPLOAD_DIR . $row['attachment'];
        if (is_file($filePath)) @unlink($filePath);
    }

    $stmt = $conn->prepare("DELETE FROM ProjectAttachments WHERE id = ?");
    $stmt->bind_param("i", $deleteId);
    $stmt->execute();
    $stmt->close();

    json_ok(["message" => "Attachment deleted", "deleted_id" => $deleteId]);
}

/* ==========================
   ADD LINK
   FIX: attachment is NOT NULL in schema → insert '' explicitly
========================== */
if (isset($_POST['project_id'], $_POST['link'])) {
    $project_id = (int)$_POST['project_id'];
    $link       = trim($_POST['link']);

    if ($project_id <= 0)    json_error("Invalid project ID");
    if ($link === '')         json_error("Empty link");
    if (strlen($link) > 500) json_error("Link too long (max 500 chars)");

    // attachment = '' (satisfies NOT NULL), original_filename = '' for links
    $stmt = $conn->prepare(
        "INSERT INTO ProjectAttachments (project_id, attachment, original_filename, link, uploaded_by)
         VALUES (?, '', '', ?, ?)"
    );
    $stmt->bind_param("isi", $project_id, $link, $userId);
    if (!$stmt->execute()) { $stmt->close(); json_error("DB insert failed: " . $conn->error, 500); }
    $newId = $stmt->insert_id;
    $stmt->close();

    json_ok(["attachment" => fetchRow($conn, $newId)]);
}

/* ==========================
   UPLOAD FILE
========================== */
$project_id = (int)($_POST['project_id'] ?? 0);
if ($project_id <= 0) json_error("Invalid project ID");
if (!isset($_FILES['file'])) json_error("Missing file");

$file = $_FILES['file'];

if ((int)$file['error'] !== UPLOAD_ERR_OK) {
    $phpErrors = [
        UPLOAD_ERR_INI_SIZE   => "File exceeds server limit",
        UPLOAD_ERR_FORM_SIZE  => "File exceeds form limit",
        UPLOAD_ERR_PARTIAL    => "File only partially uploaded",
        UPLOAD_ERR_NO_FILE    => "No file was uploaded",
        UPLOAD_ERR_NO_TMP_DIR => "Missing temporary folder",
        UPLOAD_ERR_CANT_WRITE => "Failed to write file to disk",
        UPLOAD_ERR_EXTENSION  => "Upload blocked by server extension",
    ];
    json_error($phpErrors[$file['error']] ?? "Upload error code: " . $file['error']);
}

$origName = $file['name']     ?? '';
$tmpPath  = $file['tmp_name'] ?? '';
$size     = (int)($file['size'] ?? 0);

if (!is_uploaded_file($tmpPath)) json_error("Invalid upload source");
if ($size <= 0)                  json_error("Empty file");
if ($size > $MAX_BYTES)          json_error("File too large (max 25 MB)");

$ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
if ($ext === '' || !in_array($ext, $ALLOWED_EXT, true)) {
    json_error("File type '.$ext' not allowed. Allowed: " . implode(', ', $ALLOWED_EXT));
}

// Collision-proof server filename; keep original for display
$stamp        = date('Ymd_His');
$rand         = bin2hex(random_bytes(6));
$safeFilename = "p{$project_id}_u{$userId}_{$stamp}_{$rand}.{$ext}";
$destPath     = $UPLOAD_DIR . $safeFilename;

if (!move_uploaded_file($tmpPath, $destPath)) json_error("Failed to save file on server", 500);

// Store both: safe server name (attachment) and original display name (original_filename)
$stmt = $conn->prepare(
    "INSERT INTO ProjectAttachments (project_id, attachment, original_filename, uploaded_by)
     VALUES (?, ?, ?, ?)"
);
$stmt->bind_param("issi", $project_id, $safeFilename, $origName, $userId);
if (!$stmt->execute()) {
    $stmt->close();
    @unlink($destPath);
    json_error("DB insert failed: " . $conn->error, 500);
}
$newId = $stmt->insert_id;
$stmt->close();

json_ok(["attachment" => fetchRow($conn, $newId)]);