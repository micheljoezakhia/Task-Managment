<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

// Get JSON input
$data = json_decode(file_get_contents("php://input"), true);

// Validate required fields
$user_id = $data['user_id'] ?? null;
$message = $data['message'] ?? null;
$type = $data['type'] ?? 'task'; // default to 'task'

if (!$user_id || !$message) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "error" => "Missing required fields: user_id and message are required"
    ]);
    exit;
}

// Optional fields
$project_id = $data['project_id'] ?? null;
$team_id = $data['team_id'] ?? null;
$task_id = $data['task_id'] ?? null;
$link = $data['link'] ?? null;
$metadata = $data['metadata'] ?? null;

// Validate metadata is valid JSON if provided
$metadata_json = null;
if ($metadata !== null) {
    if (is_array($metadata)) {
        $metadata_json = json_encode($metadata);
    } else if (is_string($metadata)) {
        // Validate it's valid JSON
        json_decode($metadata);
        if (json_last_error() === JSON_ERROR_NONE) {
            $metadata_json = $metadata;
        } else {
            http_response_code(400);
            echo json_encode([
                "success" => false,
                "error" => "Invalid JSON in metadata field"
            ]);
            exit;
        }
    }
}

try {
    $stmt = $conn->prepare("
        INSERT INTO Notifications 
        (user_id, project_id, team_id, task_id, metadata, message, link, type, is_read, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, NOW())
    ");
    
    $stmt->bind_param(
        "iiiissss",
        $user_id,
        $project_id,
        $team_id,
        $task_id,
        $metadata_json,
        $message,
        $link,
        $type
    );
    
    if ($stmt->execute()) {
        $notification_id = $conn->insert_id;
        
        echo json_encode([
            "success" => true,
            "notification_id" => $notification_id,
            "message" => "Notification created successfully"
        ]);
    } else {
        http_response_code(500);
        echo json_encode([
            "success" => false,
            "error" => "Failed to create notification: " . $stmt->error
        ]);
    }
    
    $stmt->close();
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "error" => "Server error: " . $e->getMessage()
    ]);
}

$conn->close();
?>