<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'POST') {
    $data = json_decode(file_get_contents('php://input'), true);

    $task_template_id = $data['task_template_id'] ?? null;
    $title = $data['title'] ?? null;
    $description = $data['description'] ?? '';

    if (!$task_template_id || !$title) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing task_template_id or title']);
        exit;
    }

    $stmt = $conn->prepare("INSERT INTO SubtaskTemplates (task_template_id, title, description) VALUES (?, ?, ?)");
    $stmt->bind_param("iss", $task_template_id, $title, $description);

    if ($stmt->execute()) {
        echo json_encode(['message' => 'SubtaskTemplate created', 'id' => $stmt->insert_id]);
    } else {
        http_response_code(500);
        echo json_encode(['error' => $stmt->error]);
    }

    $stmt->close();

} elseif ($method === 'GET') {
    $task_template_id = isset($_GET['task_template_id']) ? intval($_GET['task_template_id']) : 0;

    if (!$task_template_id) {
        http_response_code(400);
        echo json_encode(["error" => "Missing task_template_id"]);
        exit;
    }

    $stmt = $conn->prepare("SELECT * FROM SubtaskTemplates WHERE task_template_id = ?");
    $stmt->bind_param("i", $task_template_id);
    $stmt->execute();
    $result = $stmt->get_result();

    $subtasks = [];
    while ($row = $result->fetch_assoc()) {
        $subtasks[] = $row;
    }

    echo json_encode($subtasks);

    $stmt->close();

} elseif ($method === 'DELETE') {
    $id = isset($_GET['id']) ? intval($_GET['id']) : 0;

    if (!$id) {
        http_response_code(400);
        echo json_encode(["error" => "Missing or invalid subtask template ID"]);
        exit;
    }

    $stmt = $conn->prepare("DELETE FROM SubtaskTemplates WHERE id = ?");
    $stmt->bind_param("i", $id);

    if ($stmt->execute()) {
        if ($stmt->affected_rows > 0) {
            echo json_encode(["message" => "SubtaskTemplate deleted"]);
        } else {
            http_response_code(404);
            echo json_encode(["error" => "SubtaskTemplate not found"]);
        }
    } else {
        http_response_code(500);
        echo json_encode(["error" => $stmt->error]);
    }

    $stmt->close();

} else {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed"]);
}

$conn->close();
