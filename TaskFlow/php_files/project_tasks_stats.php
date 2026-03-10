<?php
require_once 'cors.php';
require_once 'db_connection.php';

$project_id = isset($_GET["project_id"]) ? intval($_GET["project_id"]) : 0;
if ($project_id === 0) {
    http_response_code(400);
    echo json_encode(["success" => false, "error" => "Missing or invalid project_id"]);
    exit;
}

$today = date("Y-m-d");
$soon = date("Y-m-d", strtotime("+7 days"));

// Query to get counts by status
$sql = "
SELECT 
    COUNT(*) AS total,
    SUM(status = 'Not Started') AS pending,
    SUM(status = 'In Progress') AS inProgress,
    SUM(status = 'Completed') AS completed,
    SUM(due_date < ? AND status != 'Completed') AS overdue,
    SUM(due_date BETWEEN ? AND ? AND status != 'Completed') AS upcomingDeadlines
FROM Tasks
WHERE project_id = ?
";

$stmt = $conn->prepare($sql);
$stmt->bind_param("sssi", $today, $today, $soon, $project_id);
$stmt->execute();
$result = $stmt->get_result();
$stats = $result->fetch_assoc();

echo json_encode([
    "success" => true,
    "stats" => [
        "total" => intval($stats["total"]),
        "pending" => intval($stats["pending"]),
        "inProgress" => intval($stats["inProgress"]),
        "completed" => intval($stats["completed"]),
        "overdue" => intval($stats["overdue"]),
        "upcomingDeadlines" => intval($stats["upcomingDeadlines"]),
    ]
]);

$stmt->close();
$conn->close();
?>
