<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

// Only allow GET
if ($_SERVER['REQUEST_METHOD'] !== "GET") {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

// --------------------
// Get parameters from frontend
// --------------------
$user_id = isset($_GET["user_id"]) ? intval($_GET["user_id"]) : 0;
$is_admin = isset($_GET["is_admin"]) && ($_GET["is_admin"] === "1");
$userTeams = isset($_GET["teamIds"]) ? json_decode($_GET["teamIds"], true) : [];

// --------------------
// Step 1: Fetch Tasks with team assignment matrix
// --------------------
$baseQuery = "
    SELECT 
        t.id,
        t.template_id,
        tt.name AS template_name,
        tt.team_id AS team_id,
        t.description,
        np.id AS project_id,
        np.name AS project_name,
        u.id AS assigned_to_user_id,
        u.username AS assigned_to,
        tm.name AS team_name,
        t.due_date,
        t.status,
        t.created_at,
        t.current_progress_percent
    FROM Tasks t
    LEFT JOIN TaskTemplates tt ON t.template_id = tt.id
    LEFT JOIN NewProjects np ON t.project_id = np.id
    LEFT JOIN Users u ON t.assigned_to_user_id = u.id
    LEFT JOIN Teams tm ON tt.team_id = tm.id
";

// Apply permission filtering for non-admins
$params = [];
$types = '';
    $baseQuery .= " WHERE t.assigned_to_user_id = ?";
    $types = 'i';
    $params = [$user_id];
$baseQuery .= " ORDER BY t.created_at DESC";

// Prepare and execute
$stmt = $conn->prepare($baseQuery);
if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

// --------------------
// Step 2: Collect tasks and prepare for subtasks
// --------------------
$tasks = [];
$taskIds = [];
while ($row = $result->fetch_assoc()) {
    $row['subtasks'] = [];
    $taskIds[] = $row['id'];

    // numeric type consistency
    $row['id'] = (int)$row['id'];
    $row['template_id'] = isset($row['template_id']) ? (int)$row['template_id'] : null;
    $row['team_id'] = isset($row['team_id']) ? (int)$row['team_id'] : null;
    $row['project_id'] = isset($row['project_id']) ? (int)$row['project_id'] : null;
    $row['assigned_to_user_id'] = isset($row['assigned_to_user_id']) ? (int)$row['assigned_to_user_id'] : null;

    $tasks[$row['id']] = $row;
}

// --------------------
// Step 3: Fetch all subtasks at once
// --------------------
if (!empty($taskIds)) {
    $placeholders = implode(',', array_fill(0, count($taskIds), '?'));
    $types = str_repeat('i', count($taskIds));

    $subQuery = "SELECT id, task_id, title, description, status, current_progress_percent FROM Subtasks WHERE task_id IN ($placeholders)";
    $subStmt = $conn->prepare($subQuery);
    $subStmt->bind_param($types, ...$taskIds);
    $subStmt->execute();
    $subResult = $subStmt->get_result();

    while ($sub = $subResult->fetch_assoc()) {
        $taskId = $sub['task_id'];
        $sub['id'] = (int)$sub['id'];
        $tasks[$taskId]['subtasks'][] = $sub;
    }
}

// --------------------
// Step 4: Compute task progress
// --------------------
foreach ($tasks as &$task) {
    $progressValues = [];
    if (!empty($task['subtasks'])) {
        foreach ($task['subtasks'] as $sub) {
            $progressValues[] = isset($sub['current_progress_percent'])
                ? (int)$sub['current_progress_percent']
                : (($sub['status'] === 'Completed') ? 100 : 0);
        }
        $task['current_progress_percent'] = round(array_sum($progressValues) / count($progressValues));
    } else {
        $task['current_progress_percent'] = isset($task['current_progress_percent']) ? (int)$task['current_progress_percent'] : 0;
    }
}

// --------------------
// Step 5: Return JSON
// --------------------
echo json_encode([
    "success" => true,
    "tasks" => array_values($tasks)
]);
exit;
