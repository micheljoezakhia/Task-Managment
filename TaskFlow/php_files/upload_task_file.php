<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");
error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

function json_ok($d = [])         { echo json_encode(["success" => true]  + $d); exit; }
function json_error($m, $c = 400) { http_response_code($c); echo json_encode(["success" => false, "message" => $m]); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST')    json_error("Only POST allowed", 405);

// ── Auth ──────────────────────────────────────────────────────────────────────
$userId = (int)($_SERVER['HTTP_X_USER_ID'] ?? 0);
if ($userId <= 0) json_error("Unauthorized", 401);

$taskId = (int)($_POST['task_id'] ?? 0);
if ($taskId <= 0) json_error("No task_id provided");

// ── Config ────────────────────────────────────────────────────────────────────
$UPLOAD_DIR = dirname(__DIR__) . '/uploads/tasks/';
$MAX_BYTES   = 25 * 1024 * 1024;
$ALLOWED_EXT = ['pdf','doc','docx','xls','xlsx','csv','png','jpg','jpeg','gif','txt','zip','rar'];

if (!is_dir($UPLOAD_DIR)) mkdir($UPLOAD_DIR, 0755, true);

/* ==========================
   ADD LINK
========================== */
if (isset($_POST['link'])) {
    $link = trim($_POST['link']);
    if ($link === '')         json_error("Empty link");
    if (strlen($link) > 500) json_error("Link too long (max 500 chars)");

    // Display label: use a custom label if provided, otherwise the URL itself
    $label = trim($_POST['label'] ?? '') ?: $link;
    if (strlen($label) > 255) $label = substr($label, 0, 252) . '...';

    $stmt = $conn->prepare(
        "INSERT INTO TaskFiles (task_id, uploaded_by, filename, filepath, link, upload_date)
         VALUES (?, ?, ?, '', ?, NOW())"
    );
    $stmt->bind_param("iiss", $taskId, $userId, $label, $link);
    if (!$stmt->execute()) { $stmt->close(); json_error("DB insert failed: " . $conn->error, 500); }
    $newId = $stmt->insert_id;
    $stmt->close();

    json_ok(["file" => fetchFileRow($conn, $newId)]);
}

/* ==========================
   UPLOAD FILES (multi)
========================== */
if (!isset($_FILES['files'])) json_error("No files uploaded");

$PHP_ERRORS = [
    UPLOAD_ERR_INI_SIZE   => "Exceeds server size limit",
    UPLOAD_ERR_FORM_SIZE  => "Exceeds form size limit",
    UPLOAD_ERR_PARTIAL    => "Only partially uploaded",
    UPLOAD_ERR_NO_FILE    => "No file was uploaded",
    UPLOAD_ERR_NO_TMP_DIR => "Missing temporary folder",
    UPLOAD_ERR_CANT_WRITE => "Failed to write to disk",
    UPLOAD_ERR_EXTENSION  => "Blocked by server extension",
];

$uploaded = [];
$errors   = [];

foreach ($_FILES['files']['name'] as $i => $origName) {
    $tmpName = $_FILES['files']['tmp_name'][$i];
    $errCode = (int)$_FILES['files']['error'][$i];
    $size    = (int)($_FILES['files']['size'][$i] ?? 0);

    if ($errCode !== UPLOAD_ERR_OK)  { $errors[] = "$origName: " . ($PHP_ERRORS[$errCode] ?? "Error $errCode"); continue; }
    if (!is_uploaded_file($tmpName)) { $errors[] = "$origName: Invalid upload source"; continue; }
    if ($size <= 0)                  { $errors[] = "$origName: Empty file"; continue; }
    if ($size > $MAX_BYTES)          { $errors[] = "$origName: Too large (max 25 MB)"; continue; }

    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    if ($ext === '' || !in_array($ext, $ALLOWED_EXT, true)) {
        $errors[] = "$origName: File type '.$ext' not allowed";
        continue;
    }

    // Each file gets its own timestamp + random suffix → no collisions
    $rand         = bin2hex(random_bytes(8));
    $safeDiskName = "t{$taskId}_u{$userId}_" . date('Ymd_His') . "_{$rand}.{$ext}";
    $targetPath   = $UPLOAD_DIR . $safeDiskName;
    $relativePath = "uploads/tasks/" . $safeDiskName;

    if (!move_uploaded_file($tmpName, $targetPath)) {
        $errors[] = "$origName: Failed to save on server";
        continue;
    }

    $stmt = $conn->prepare(
        "INSERT INTO TaskFiles (task_id, uploaded_by, filepath, filename, upload_date)
         VALUES (?, ?, ?, ?, NOW())"
    );
    $stmt->bind_param("iiss", $taskId, $userId, $relativePath, $origName);

    if ($stmt->execute()) {
        $uploaded[] = fetchFileRow($conn, $stmt->insert_id);
    } else {
        @unlink($targetPath);
        $errors[] = "$origName: DB insert failed";
    }
    $stmt->close();
}

json_ok(["uploaded" => $uploaded, "errors" => $errors]);

// ── Helper ────────────────────────────────────────────────────────────────────
function fetchFileRow($conn, $id) {
    $stmt = $conn->prepare("
        SELECT tf.id, tf.task_id, tf.filename, tf.filepath, tf.link,
               tf.upload_date, tf.uploaded_by, u.username AS uploaded_by_name
        FROM TaskFiles tf
        LEFT JOIN Users u ON u.id = tf.uploaded_by
        WHERE tf.id = ?
    ");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row;
}