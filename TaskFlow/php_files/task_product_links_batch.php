<?php
// ⭐ ADD THESE LINES AT THE VERY TOP (before anything else)
header("Access-Control-Allow-Origin: http://localhost:5173");
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-User-Id, X-User-Role, X-Teams-Led");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

require_once 'cors.php';
require_once 'db_connection.php';

function ok($data = []) { 
    echo json_encode(['success' => true] + $data); 
    exit; 
}

function err($msg, $code = 400) { 
    http_response_code($code); 
    echo json_encode(['success' => false, 'error' => $msg]); 
    exit; 
}

// ==========================================
// BATCH FETCH: Get product links for multiple tasks at once
// ==========================================
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    err('Method not allowed', 405);
}

$task_ids_raw = $_GET['task_ids'] ?? '';
if (empty($task_ids_raw)) {
    err('Missing task_ids parameter');
}

// Parse comma-separated task IDs
$task_ids = array_map('intval', explode(',', $task_ids_raw));
$task_ids = array_filter($task_ids, fn($id) => $id > 0);

if (empty($task_ids)) {
    ok(['links' => []]);
}

// Prepare placeholders for IN clause
$placeholders = implode(',', array_fill(0, count($task_ids), '?'));
$types = str_repeat('i', count($task_ids));

$sql = "
SELECT 
    tpl.id,
    tpl.task_id,
    tpl.product_id,
    tpl.serial_text,
    p.name AS product_name
FROM task_product_links tpl
LEFT JOIN Products p ON p.id = tpl.product_id
WHERE tpl.task_id IN ($placeholders)
ORDER BY tpl.task_id ASC, tpl.id ASC
";

$stmt = $conn->prepare($sql);
$stmt->bind_param($types, ...$task_ids);
$stmt->execute();
$result = $stmt->get_result();

// Group by task_id
$links = [];
while ($row = $result->fetch_assoc()) {
    $task_id = (int)$row['task_id'];
    if (!isset($links[$task_id])) {
        $links[$task_id] = [];
    }
    $links[$task_id][] = [
        'id' => (int)$row['id'],
        'task_id' => $task_id,
        'product_id' => $row['product_id'] ? (int)$row['product_id'] : null,
        'serial_text' => $row['serial_text'],
        'product_name' => $row['product_name']
    ];
}

$stmt->close();

ok(['links' => $links]);
?>