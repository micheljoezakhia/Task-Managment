<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

$project_id = isset($_GET['project_id']) ? intval($_GET['project_id']) : null;
$team_ids_param = isset($_GET['team_ids']) ? $_GET['team_ids'] : ""; // user teams

if (!$project_id) {
    echo json_encode(["error" => "Project ID is required"]);
    exit();
}

// Parse user team IDs
$user_team_ids = [];
if ($team_ids_param !== "") {
    $user_team_ids = array_filter(array_map('intval', explode(",", $team_ids_param)));
}

// Build base SQL
$sql = "
    SELECT DISTINCT t.id, t.name, t.description
    FROM Teams t
    INNER JOIN ProjectTeams pt ON t.id = pt.team_id
    LEFT JOIN TeamAccessMatrix tam ON tam.can_assign_to_team_id = t.id
    WHERE pt.project_id = ?
";

// Params for prepared statement
$params = [$project_id];
$types = "i";

// Add user team visibility logic
if (count($user_team_ids) > 0) {
    $placeholders = implode(',', array_fill(0, count($user_team_ids), '?'));
    $sql .= " AND (t.id IN ($placeholders) OR tam.team_id IN ($placeholders))";
    $types .= str_repeat('i', count($user_team_ids) * 2);
    $params = array_merge($params, $user_team_ids, $user_team_ids);
}

// Prepare and execute
$stmt = $conn->prepare($sql);
if (!$stmt) {
    echo json_encode(["error" => "Failed to prepare statement: " . $conn->error]);
    exit();
}

// bind params dynamically
$stmt->bind_param($types, ...$params);
$stmt->execute();
$result = $stmt->get_result();

$teams = [];
while ($row = $result->fetch_assoc()) {
    $teams[] = $row;
}

// === Calculate team progress ===
// For each team: count tasks and average progress. If count == 0 => team_progress = null
foreach ($teams as &$team) {
    $team_id = intval($team['id']);

    $progress_sql = "
        SELECT COUNT(*) AS task_count, AVG(current_progress_percent) AS avg_progress
        FROM Tasks
        WHERE project_id = ? AND template_id IN (
            SELECT id FROM TaskTemplates WHERE team_id = ?
        )
    ";
    $progress_stmt = $conn->prepare($progress_sql);
    if ($progress_stmt) {
        $progress_stmt->bind_param("ii", $project_id, $team_id);
        $progress_stmt->execute();
        $progress_result = $progress_stmt->get_result();
        $progress_row = $progress_result->fetch_assoc();

        $task_count = intval($progress_row['task_count'] ?? 0);
        $team['task_count'] = $task_count;

        if ($task_count > 0) {
            // there are tasks → round avg progress
            $avg = $progress_row['avg_progress'];
            $team['team_progress'] = $avg !== null ? round($avg) : 0;
        } else {
            // no tasks → indicate uncalculated (null)
            $team['team_progress'] = null;
        }
    } else {
        $team['task_count'] = 0;
        $team['team_progress'] = null;
    }
}

echo json_encode($teams);

$conn->close();
?>
