<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Read JSON POST body
$input = json_decode(file_get_contents('php://input'), true);

$is_admin   = isset($input["isAdmin"])    && $input["isAdmin"] === true;
$user_id    = isset($input["userId"])     ? intval($input["userId"])    : 0;
$project_id = isset($input["projectId"]) ? intval($input["projectId"]) : 0;
$teamsLed   = isset($input["teamsLed"])  && is_array($input["teamsLed"]) ? $input["teamsLed"] : [];

if ($project_id === 0) {
    http_response_code(400);
    echo json_encode(["error" => "Missing or invalid projectId"]);
    exit;
}

// Shared SELECT columns used across all query branches
define('TASK_SELECT_COLUMNS', "
    SELECT
        t.id,
        t.title,
        t.description,
        tt.name              AS template_name,
        tt.team_id,
        u.username           AS assigned_to,
        p.name               AS project_name,
        tm.name              AS team_name,
        t.start_date,
        t.due_date,
        t.status,
        t.current_progress_percent
    FROM Tasks t
    LEFT JOIN TaskTemplates  tt ON t.template_id        = tt.id
    LEFT JOIN Users           u ON t.assigned_to_user_id = u.id
    LEFT JOIN NewProjects      p ON t.project_id          = p.id
    LEFT JOIN Teams           tm ON tt.team_id            = tm.id
");

$tasks = [];

if ($is_admin) {
    // ── Admin: all tasks for the project ────────────────────────────────────
    $sql  = TASK_SELECT_COLUMNS . "
        WHERE t.project_id = ?
        ORDER BY t.due_date ASC
    ";

    $stmt = $conn->prepare($sql);
    if ($stmt === false) {
        http_response_code(500);
        echo json_encode(["error" => "Failed to prepare statement: " . $conn->error]);
        $conn->close();
        exit;
    }

    $stmt->bind_param("i", $project_id);

} else {
    // ── Non-admin: tasks the user can see ────────────────────────────────────
    $teamsLedInt   = array_map('intval', $teamsLed);
    $teamsLedCount = count($teamsLedInt);

    if ($teamsLedCount > 0) {
        // Tasks assigned to user OR belonging to a team they lead
        $placeholders = implode(',', array_fill(0, $teamsLedCount, '?'));

        $sql = TASK_SELECT_COLUMNS . "
            WHERE t.project_id = ?
              AND (t.assigned_to_user_id = ? OR tt.team_id IN ($placeholders))
            ORDER BY t.due_date ASC
        ";

        $stmt = $conn->prepare($sql);
        if ($stmt === false) {
            http_response_code(500);
            echo json_encode(["error" => "Failed to prepare statement: " . $conn->error]);
            $conn->close();
            exit;
        }

        // Types: project_id (i) + user_id (i) + teamsLed (i × N)
        $types  = str_repeat('i', 2 + $teamsLedCount);
        $params = array_merge([$project_id, $user_id], $teamsLedInt);

        // Build references required by call_user_func_array + bind_param
        $bind_args = [$types];
        foreach ($params as $i => $val) {
            $varName       = 'param_' . $i;
            $$varName      = $val;
            $bind_args[]   = &$$varName;
        }

        call_user_func_array([$stmt, 'bind_param'], $bind_args);

    } else {
        // User leads no teams — only show tasks assigned directly to them
        $sql = TASK_SELECT_COLUMNS . "
            WHERE t.project_id         = ?
              AND t.assigned_to_user_id = ?
            ORDER BY t.due_date ASC
        ";

        $stmt = $conn->prepare($sql);
        if ($stmt === false) {
            http_response_code(500);
            echo json_encode(["error" => "Failed to prepare statement: " . $conn->error]);
            $conn->close();
            exit;
        }

        $stmt->bind_param("ii", $project_id, $user_id);
    }
}

$stmt->execute();
$result = $stmt->get_result();

if (!$result) {
    http_response_code(500);
    echo json_encode(["error" => "Failed to fetch tasks: " . $conn->error]);
    $conn->close();
    exit;
}

while ($row = $result->fetch_assoc()) {
    $tasks[] = $row;
}

$stmt->close();
$conn->close();

echo json_encode(["tasks" => $tasks]);
?>