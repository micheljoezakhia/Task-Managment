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

// ---- INPUT ----
$subtaskId = isset($_GET['subtask_id']) ? (int)$_GET['subtask_id'] : 0;
if ($subtaskId <= 0) {
    echo json_encode(['success' => false, 'message' => 'Invalid subtask_id']);
    exit;
}

// ---- QUERY ----
$sql = "
    SELECT
        sf.id,
        sf.filename,
        sf.upload_date,
        u.username AS uploaded_by_name
    FROM SubtaskFiles sf
    LEFT JOIN Users u ON u.id = sf.uploaded_by
    WHERE sf.subtask_id = ?
    ORDER BY sf.upload_date DESC
";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $subtaskId);
$stmt->execute();
$result = $stmt->get_result();

$files = [];
while ($row = $result->fetch_assoc()) {
    $files[] = $row;
}

$stmt->close();
$conn->close();

echo json_encode([
    'success' => true,
    'files' => $files
]);
exit;
