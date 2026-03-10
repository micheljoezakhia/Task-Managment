<?php
header('Content-Type: application/json');
error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once 'cors.php';
require_once 'db_connection.php';

// -------------------------
// Input validation
// -------------------------
$project_id = isset($_GET['project_id']) ? intval($_GET['project_id']) : 0;
$team_id    = isset($_GET['team_id']) ? intval($_GET['team_id']) : 0;

if (!$project_id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing project_id"]);
    exit();
}

// -------------------------
// Auth headers
// -------------------------
$user_id   = $_SERVER['HTTP_X_USER_ID'] ?? null;
$user_role = $_SERVER['HTTP_X_USER_ROLE'] ?? "user"; // admin | team_leader | user

if (!$user_id) {
    http_response_code(401);
    echo json_encode(["error" => "Missing auth headers"]);
    exit();
}

// -------------------------
// Determine accessible teams
// -------------------------
$accessibleTeamIds = [];

if ($user_role === "admin") {
    $teamRes = $conn->query("SELECT id FROM Teams");
    while ($row = $teamRes->fetch_assoc()) {
        $accessibleTeamIds[] = $row['id'];
    }
} else {
    // Direct team memberships
    $stmt = $conn->prepare("SELECT team_id FROM UserTeams WHERE user_id = ?");
    $stmt->bind_param("i", $user_id);
    $stmt->execute();
    $res = $stmt->get_result();
    while ($row = $res->fetch_assoc()) {
        $accessibleTeamIds[] = $row['team_id'];
    }
    $stmt->close();

    // Additional teams via TeamAccessMatrix
    if (!empty($accessibleTeamIds)) {
        $placeholders = implode(",", array_fill(0, count($accessibleTeamIds), "?"));
        $types = str_repeat("i", count($accessibleTeamIds));

        $stmt = $conn->prepare("
            SELECT can_assign_to_team_id 
            FROM TeamAccessMatrix 
            WHERE team_id IN ($placeholders)
        ");
        $stmt->bind_param($types, ...$accessibleTeamIds);
        $stmt->execute();
        $res = $stmt->get_result();
        while ($row = $res->fetch_assoc()) {
            $accessibleTeamIds[] = $row['can_assign_to_team_id'];
        }
        $stmt->close();
    }

    // Deduplicate
    $accessibleTeamIds = array_values(array_unique($accessibleTeamIds));
}

// -------------------------
// Check team access
// -------------------------
if ($team_id && !in_array($team_id, $accessibleTeamIds)) {
    http_response_code(403);
    echo json_encode(["error" => "Access to this team is forbidden"]);
    exit();
}

if (empty($accessibleTeamIds)) {
    echo json_encode(["tasks" => []]);
    exit();
}

// -------------------------
// Fetch tasks
// -------------------------
$params = [$project_id]; // first param: project_id
$types  = "i";

$sql = "
    SELECT 
        t.id,
        t.template_id,
        t.project_id,
        tt.name AS template_name,       -- <- fetch template name instead of task title
        t.description,
        t.status,
        t.start_date,
        t.due_date,
        t.assigned_to_user_id,
        u.username AS assigned_to_username,
        t.created_by_user_id,
        t.current_progress_percent,
        tt.team_id
    FROM Tasks t
    INNER JOIN TaskTemplates tt ON t.template_id = tt.id
    LEFT JOIN Users u ON t.assigned_to_user_id = u.id
    WHERE t.project_id = ?
";


// If team_id is provided, fetch only that team, else all accessible teams
if ($team_id) {
    $sql .= " AND tt.team_id = ?";
    $types .= "i";
    $params[] = $team_id;
} else {
    $placeholders = implode(",", array_fill(0, count($accessibleTeamIds), "?"));
    $sql .= " AND tt.team_id IN ($placeholders)";
    $types .= str_repeat("i", count($accessibleTeamIds));
    $params = array_merge($params, $accessibleTeamIds);
}

$sql .= " ORDER BY t.id ASC";

// Prepare & bind dynamically
$stmt = $conn->prepare($sql);
$stmt->bind_param($types, ...$params);
$stmt->execute();
$result = $stmt->get_result();

$tasks = [];
while ($task = $result->fetch_assoc()) {
    // Fetch subtasks
    $subStmt = $conn->prepare("
        SELECT 
            s.id, s.task_id, s.title, s.description, s.status,
            s.start_date, s.due_date, s.assigned_to_user_id,
            u.username AS assigned_to_username,
            s.current_progress_percent
        FROM Subtasks s
        LEFT JOIN Users u ON s.assigned_to_user_id = u.id
        WHERE s.task_id = ?
        ORDER BY s.id ASC
    ");
    $subStmt->bind_param("i", $task['id']);
    $subStmt->execute();
    $subRes = $subStmt->get_result();

    $subtasks = [];
    while ($sub = $subRes->fetch_assoc()) {
        $subtasks[] = $sub;
    }
    $subStmt->close();

    $task['subtasks'] = $subtasks;
    $tasks[] = $task;
}

$stmt->close();
$conn->close();

echo json_encode(["tasks" => $tasks]);
