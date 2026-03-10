<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

// ---- AUTH ----
$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;
$userRole = $_SERVER['HTTP_X_USER_ROLE'] ?? 'user';

if (!$userId) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

// ---- GET FILE OWNER ----
function getFileOwner($conn, $id) {
    $stmt = $conn->prepare("SELECT uploaded_by FROM SubtaskFiles WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $stmt->bind_result($owner);
    $stmt->fetch();
    $stmt->close();
    return $owner;
}

// ---- DELETE ----
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    parse_str(file_get_contents("php://input"), $data);
    $id = (int)($data['id'] ?? $_GET['id'] ?? 0);

    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid id']);
        exit;
    }

    $owner = getFileOwner($conn, $id);
    if ($userRole !== 'admin' && (int)$owner !== (int)$userId) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Permission denied']);
        exit;
    }

    $stmt = $conn->prepare("DELETE FROM SubtaskFiles WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $stmt->close();

    echo json_encode(['success' => true]);
    exit;
}

// ---- RENAME ----
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    $data = json_decode(file_get_contents("php://input"), true);
    $id = (int)($data['id'] ?? 0);
    $filename = trim($data['filename'] ?? '');

    if ($id <= 0 || $filename === '') {
        http_response_code(400);
        echo json_encode(['success' => false, 'message' => 'Invalid input']);
        exit;
    }

    $owner = getFileOwner($conn, $id);
    if ($userRole !== 'admin' && (int)$owner !== (int)$userId) {
        http_response_code(403);
        echo json_encode(['success' => false, 'message' => 'Permission denied']);
        exit;
    }

    $stmt = $conn->prepare("UPDATE SubtaskFiles SET filename = ? WHERE id = ?");
    $stmt->bind_param("si", $filename, $id);
    $stmt->execute();
    $stmt->close();

    echo json_encode(['success' => true]);
    exit;
}

http_response_code(405);
echo json_encode(['success' => false, 'message' => 'Method not allowed']);
exit;
