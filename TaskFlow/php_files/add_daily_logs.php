<?php
include_once 'cors.php';
include_once 'db_connection.php';

// Required POST parameters
$user_id = $_POST['user_id'] ?? null;
$subtask_id = $_POST['subtask_id'] ?? null;
$progress_percent = $_POST['progress_percent'] ?? null;
$comment = $_POST['comment'] ?? "";

if (!$user_id || !$subtask_id || $progress_percent === null) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields"]);
    exit();
}

$progress_percent = (int)$progress_percent;
if ($progress_percent < 0 || $progress_percent > 100) {
    http_response_code(400);
    echo json_encode(["error" => "Progress percent must be between 0 and 100"]);
    exit();
}

// Handle file upload if exists
$file_path = null;
if (isset($_FILES['file']) && $_FILES['file']['error'] === UPLOAD_ERR_OK) {
    $uploadDir = __DIR__ . "/uploads/";
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }

    $tmpName = $_FILES['file']['tmp_name'];
    $originalName = basename($_FILES['file']['name']);
    $ext = pathinfo($originalName, PATHINFO_EXTENSION);

    // Sanitize file name and add timestamp to avoid conflicts
    $safeName = preg_replace("/[^a-zA-Z0-9_\-\.]/", "_", pathinfo($originalName, PATHINFO_FILENAME));
    $newName = $safeName . "_" . time() . "." . $ext;

    $destination = $uploadDir . $newName;

    if (move_uploaded_file($tmpName, $destination)) {
        // Save relative path to file (adjust if needed)
        $file_path = "uploads/" . $newName;
    } else {
        http_response_code(500);
        echo json_encode(["error" => "Failed to upload file"]);
        exit();
    }
}

// Prepare and execute insert query
$stmt = $mysqli->prepare("INSERT INTO daily_logs (user_id, subtask_id, progress_percent, comment, file_path, created_at) VALUES (?, ?, ?, ?, ?, NOW())");
$stmt->bind_param("iiiss", $user_id, $subtask_id, $progress_percent, $comment, $file_path);

if ($stmt->execute()) {
    echo json_encode(["success" => true, "id" => $stmt->insert_id]);
} else {
    http_response_code(500);
    echo json_encode(["error" => "Database insert failed: " . $stmt->error]);
}

$mysqli->close();
?>
