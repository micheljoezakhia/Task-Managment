<?php
require_once 'cors.php';
require_once 'db_connection.php';

try {
    // Read raw POST input JSON
    $rawInput = file_get_contents("php://input");
    $input = json_decode($rawInput, true);
    $userTeamIds = $input['teamIds'] ?? null;
    $isAdmin = $input['isAdmin'] ?? false;

    // Base query for projects
        $query = "SELECT 
            p.id,
            p.name,
            p.description,
            p.location,
            p.created_at,
            p.start_date,
            p.end_date,
            p.isActive,
            p.status,
            p.Latitude,
            p.Longitude,
            p.general_plan_attachment,

            c.name AS customer_name,

            u.id AS created_by_id,
            u.username AS created_by_name

        FROM NewProjects p
        LEFT JOIN Customers c ON p.customer_id = c.id
        LEFT JOIN Users u ON p.created_by = u.id
        WHERE 1=1
        ";



    if (!$isAdmin) {
        if ($userTeamIds && is_array($userTeamIds) && count($userTeamIds) > 0) {
            $placeholders = implode(',', array_fill(0, count($userTeamIds), '?'));
            $query .= " AND p.id IN (
                SELECT pt.project_id FROM ProjectTeams pt WHERE pt.team_id IN ($placeholders)
            )";
        } else {
            echo json_encode([
                'projects' => [],
                'debug' => [
                    'rawInput' => $rawInput,
                    'input' => $input,
                    'message' => 'No teams and not admin - returning empty'
                ]
            ]);
            exit();
        }
    }

    // Prepare statement
    $stmt = $conn->prepare($query);
    if ($stmt === false) {
        throw new Exception("Prepare failed: " . $conn->error);
    }

    // Bind parameters if needed
    if (!$isAdmin && $userTeamIds && count($userTeamIds) > 0) {
        $types = str_repeat('i', count($userTeamIds));
        $bind_names[] = $types;
        for ($i = 0; $i < count($userTeamIds); $i++) {
            $bind_name = 'bind' . $i;
            $$bind_name = $userTeamIds[$i];
            $bind_names[] = &$$bind_name;
        }
        call_user_func_array([$stmt, 'bind_param'], $bind_names);
    }

    // Execute and fetch projects
    $stmt->execute();
    $result = $stmt->get_result();
    $projects = [];
    while ($row = $result->fetch_assoc()) {
        $projects[$row['id']] = $row; // use project ID as key for easier mapping later
    }
    $stmt->close();

    // Fetch all project-team mappings at once
    $teamQuery = "SELECT project_id, team_id FROM ProjectTeams";
    $teamResult = $conn->query($teamQuery);
    $projectTeamsMap = [];
    while ($row = $teamResult->fetch_assoc()) {
        $projectTeamsMap[$row['project_id']][] = intval($row['team_id']);
    }

    // Assign teamIds to each project
    foreach ($projects as $id => &$project) {
        $project['teamIds'] = $projectTeamsMap[$id] ?? [];
    }

    // Re-index projects as array
    $projects = array_values($projects);

    header('Content-Type: application/json');
    echo json_encode([
        'projects' => $projects,
        'debug' => [
            'rawInput' => $rawInput,
            'input' => $input,
            'query' => $query,
            'params' => $userTeamIds,
            'projectCount' => count($projects)
        ]
    ]);
} catch (Exception $e) {
    echo json_encode([
        "error" => $e->getMessage(),
        "debug" => [
            'rawInput' => $rawInput ?? null
        ]
    ]);
}
?>
