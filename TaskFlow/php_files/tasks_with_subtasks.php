<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

// --------------------
// Parameters from frontend
// --------------------
$user_id   = isset($_GET['user_id']) ? intval($_GET['user_id']) : 0;
$is_admin  = isset($_GET['is_admin']) && $_GET['is_admin'] === "1";
$userTeams = isset($_GET['teamIds']) ? json_decode($_GET['teamIds'], true) : [];

// --------------------
// Base query: tasks that HAVE subtasks
// --------------------
$baseQuery = "
SELECT 
    t.id,
    t.template_id,
    tt.name AS template_name,
    tt.team_id AS team_id,
    tm.name AS team_name,
    t.title,
    t.description,
    np.id AS project_id,
    np.name AS project_name,
    t.status,
    t.start_date,
    t.due_date,
    t.created_at,

    u.id AS assigned_to_user_id,
    u.username AS assigned_to,

    -- ✅ creator (admin-only display)
    t.created_by_user_id,
    uc.username AS created_by_name,

    AVG(st.current_progress_percent) AS avg_progress

FROM Tasks t
LEFT JOIN TaskTemplates tt ON t.template_id = tt.id
LEFT JOIN Teams tm ON tt.team_id = tm.id
LEFT JOIN NewProjects np ON t.project_id = np.id

LEFT JOIN Users u  ON t.assigned_to_user_id = u.id
LEFT JOIN Users uc ON t.created_by_user_id = uc.id

INNER JOIN Subtasks st ON st.task_id = t.id
WHERE 1=1
";

// --------------------
// Non-admin permission filtering
// --------------------
$params = [];
$types = '';

if (!$is_admin) {
    if (!empty($userTeams)) {
        $placeholders = implode(',', array_fill(0, count($userTeams), '?'));
        $types = str_repeat('i', count($userTeams) * 2); // both IN clauses

        $baseQuery .= "
        AND (
            tt.team_id IN ($placeholders)
            OR tt.team_id IN (
                SELECT can_assign_to_team_id
                FROM TeamAccessMatrix
                WHERE team_id IN ($placeholders)
            )
        )";
        $params = array_merge($userTeams, $userTeams);
    } else {
        // fallback: user has no team → only see tasks assigned to them
        $baseQuery .= " AND t.assigned_to_user_id = ?";
        $types = 'i';
        $params = [$user_id];
    }
}

$baseQuery .= "
GROUP BY t.id
ORDER BY t.due_date ASC, t.created_at DESC
";

// --------------------
// Prepare & execute main tasks query
// --------------------
$stmt = $conn->prepare($baseQuery);
if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

$tasks = [];
$taskIds = [];

while ($row = $result->fetch_assoc()) {
    $row['id'] = (int)$row['id'];
    $row['template_id'] = isset($row['template_id']) ? (int)$row['template_id'] : null;
    $row['team_id'] = isset($row['team_id']) ? (int)$row['team_id'] : null;
    $row['project_id'] = isset($row['project_id']) ? (int)$row['project_id'] : null;
    $row['avg_progress'] = $row['avg_progress'] !== null ? round((float)$row['avg_progress']) : 0;
    $row['subtasks'] = []; // will be filled later

    $tasks[$row['id']] = $row;
    $taskIds[] = $row['id'];
}

// --------------------
// Fetch subtasks for all tasks found
// --------------------
if (!empty($taskIds)) {
    $placeholders = implode(',', array_fill(0, count($taskIds), '?'));
    $types = str_repeat('i', count($taskIds));

    $sql = "
    SELECT 
        s.id,
        s.task_id,
        s.title,
        s.description,
        s.status,
        s.start_date,
        s.due_date,
        s.current_progress_percent,
        u.id AS assigned_to_user_id,
        u.username AS assigned_to
    FROM Subtasks s
    LEFT JOIN Users u ON s.assigned_to_user_id = u.id
    WHERE s.task_id IN ($placeholders)
    ";

    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$taskIds);
    $stmt->execute();
    $subtasksResult = $stmt->get_result();

    while ($sub = $subtasksResult->fetch_assoc()) {
        $sub['id'] = (int)$sub['id'];
        $sub['task_id'] = (int)$sub['task_id'];
        $sub['current_progress_percent'] = (int)$sub['current_progress_percent'];
        $tasks[$sub['task_id']]['subtasks'][] = $sub;
    }
}

// --------------------
// Return JSON
// --------------------
echo json_encode([
    "success" => true,
    "tasks" => array_values($tasks)
]);
exit;
