<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Validate user_id
if (!isset($_GET['user_id'])) {
    http_response_code(400);
    echo json_encode(["error" => "Missing user_id parameter"]);
    exit();
}

$userId = intval($_GET['user_id']);

// Fetch task counts by status
$query = "
    SELECT status, COUNT(*) AS count
    FROM Tasks
    WHERE assigned_to_user_id = ?
    GROUP BY status
";

$stmt = $conn->prepare($query);
if (!$stmt) {
    http_response_code(500);
    echo json_encode(["error" => "Prepare failed: " . $conn->error]);
    exit();
}

$stmt->bind_param('i', $userId);
$stmt->execute();
$result = $stmt->get_result();

// Initialize summary with all statuses
$summary = [
    'Completed' => 0,
    'In Progress' => 0,
    'Not Started' => 0
];

while ($row = $result->fetch_assoc()) {
    $summary[$row['status']] = (int)$row['count'];
}

echo json_encode($summary);

$stmt->close();
$conn->close();
?>
