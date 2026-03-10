<?php
header('Content-Type: application/json');
error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once 'cors.php';
require_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

// -------------------------
// Auth headers
// -------------------------
$user_id   = $_SERVER['HTTP_X_USER_ID'] ?? null;
$user_role = $_SERVER['HTTP_X_USER_ROLE'] ?? "user";

if (!$user_id) {
    http_response_code(401);
    echo json_encode(["error" => "Missing auth headers"]);
    exit();
}

// -------------------------
// Input payload
// -------------------------
$data = json_decode(file_get_contents('php://input'), true);

$project_id        = intval($data['project_id'] ?? 0);
$team_id           = intval($data['team_id'] ?? 0);
$template_id       = intval($data['template_id'] ?? 0);
$description       = trim($data['description'] ?? '');
$status            = $data['status'] ?? 'Not Started';
$start_date        = $data['start_date'] ?? null;
$due_date          = $data['due_date'] ?? null;
$assigned_to_user  = intval($data['assigned_to_user_id'] ?? $user_id);

// -------------------------
// Validate required fields
// -------------------------
if (!$project_id || !$team_id || !$template_id) {
    http_response_code(400);
    echo json_encode(["error" => "Template is required and team/project must exist"]);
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

    // Teams via TeamAccessMatrix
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

    $accessibleTeamIds = array_values(array_unique($accessibleTeamIds));
}

// -------------------------
// Check access to team
// -------------------------
if (!in_array($team_id, $accessibleTeamIds)) {
    http_response_code(403);
    echo json_encode(["error" => "You do not have access to assign tasks to this team"]);
    exit();
}

// -------------------------
// Determine progress
// -------------------------
$current_progress_percent = (strtolower($status) === "completed") ? 100 : 0;

// -------------------------
// Insert task
// -------------------------
$stmt = $conn->prepare("
    INSERT INTO Tasks 
        (project_id, template_id, description, status, start_date, due_date, 
         assigned_to_user_id, created_by_user_id, current_progress_percent) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
");
$stmt->bind_param(
    "iissssiii",
    $project_id,
    $template_id,
    $description,
    $status,
    $start_date,
    $due_date,
    $assigned_to_user,
    $user_id,
    $current_progress_percent
);


if ($stmt->execute()) {
    $task_id = $stmt->insert_id;
    $stmt->close();

    // Fetch the template name for the newly added task
    $stmt2 = $conn->prepare("SELECT name FROM TaskTemplates WHERE id = ?");
    $stmt2->bind_param("i", $template_id);
    $stmt2->execute();
    $res2 = $stmt2->get_result()->fetch_assoc();
    $template_name = $res2['name'] ?? "";
    // Fetch assigned user's username
    $stmt3 = $conn->prepare("SELECT username FROM Users WHERE id = ?");
    $stmt3->bind_param("i", $assigned_to_user);
    $stmt3->execute();
    $res3 = $stmt3->get_result()->fetch_assoc();
    $assigned_username = $res3['username'] ?? "";
    $stmt3->close();
// -------------------------
// TASK ASSIGNMENT NOTIFICATION
// -------------------------
if (
    $assigned_to_user &&
    $assigned_to_user !== (int)$user_id
) {
    $assigner_name = $_SERVER['HTTP_X_USERNAME'] ?? "Someone";

    notifyTaskAssigned(
        $conn,
        (int)$assigned_to_user,
        (int)$task_id,
        $template_name,
        $assigner_name,
        (int)$project_id,
        (int)$team_id
    );
}
echo json_encode([
    "success" => true,
    "task" => [
        "id" => $task_id,
        "template_name" => $template_name,
        "description" => $description,
        "status" => $status,
        "due_date" => $due_date,
        "assigned_to_user_id" => $assigned_to_user,
        "assigned_to_username" => $assigned_username, // ✅ now filled
        "subtasks" => []
    ]
]);

    
} else {
    http_response_code(500);
    echo json_encode(["error" => "Failed to create task", "debug" => $stmt->error]);
}

$conn->close();
