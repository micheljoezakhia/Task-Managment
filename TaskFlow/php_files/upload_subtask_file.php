<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

// ---- AUTH ----
$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;
if (!$userId) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Only POST allowed']);
    exit;
}

// ---- INPUT ----
$subtaskId = isset($_POST['subtask_id']) ? (int)$_POST['subtask_id'] : 0;
if ($subtaskId <= 0) {
    echo json_encode(['success' => false, 'message' => 'Invalid subtask_id']);
    exit;
}

if (!isset($_FILES['files'])) {
    echo json_encode(['success' => false, 'message' => 'No files uploaded']);
    exit;
}

// ---- CONFIG ----
$allowedExt = ['pdf','png','jpg','jpeg','gif','doc','docx','xls','xlsx','ppt','pptx','txt'];
$maxSize = 20 * 1024 * 1024; // 20MB
$uploadDir = __DIR__ . '/uploads/subtasks/';

if (!is_dir($uploadDir)) {
    mkdir($uploadDir, 0755, true);
}

$uploaded = [];
$errors = [];

// ---- UPLOAD LOOP ----
foreach ($_FILES['files']['name'] as $i => $originalName) {
    $tmp = $_FILES['files']['tmp_name'][$i];
    $size = $_FILES['files']['size'][$i];
    $error = $_FILES['files']['error'][$i];

    if ($error !== UPLOAD_ERR_OK) {
        $errors[] = "Upload error: $originalName";
        continue;
    }

    if ($size > $maxSize) {
        $errors[] = "File too large: $originalName";
        continue;
    }

    $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
    if (!in_array($ext, $allowedExt)) {
        $errors[] = "Invalid file type: $originalName";
        continue;
    }

    $safeName = uniqid() . '-' . preg_replace('/[^a-zA-Z0-9._-]/', '_', $originalName);
    $targetPath = $uploadDir . $safeName;
    $relativePath = 'uploads/subtasks/' . $safeName;

    if (!move_uploaded_file($tmp, $targetPath)) {
        $errors[] = "Failed to save: $originalName";
        continue;
    }

    $stmt = $conn->prepare("
        INSERT INTO SubtaskFiles (subtask_id, filename, filepath, uploaded_by, upload_date)
        VALUES (?, ?, ?, ?, NOW())
    ");
    $stmt->bind_param("issi", $subtaskId, $originalName, $relativePath, $userId);
    $stmt->execute();
    $stmt->close();

    $uploaded[] = $originalName;
}

$conn->close();

echo json_encode([
    'success' => count($errors) === 0,
    'uploaded' => $uploaded,
    'errors' => $errors
]);
exit;
