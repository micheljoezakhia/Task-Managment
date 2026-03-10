<?php
require_once 'cors.php';
require_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
$input = json_decode(file_get_contents('php://input'), true);

switch ($method) {
    case 'GET':
        if (isset($_GET['id'])) {
            $id = intval($_GET['id']);
            $stmt = $conn->prepare("SELECT * FROM NewProjects WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $result = $stmt->get_result();
            $project = $result->fetch_assoc();
            $stmt->close();

            if ($project) {
                $stmtTeams = $conn->prepare("SELECT t.id, t.name FROM Teams t JOIN ProjectTeams pt ON t.id = pt.team_id WHERE pt.project_id = ?");
                $stmtTeams->bind_param("i", $id);
                $stmtTeams->execute();
                $teamsResult = $stmtTeams->get_result();
                $teams = [];
                while ($team = $teamsResult->fetch_assoc()) {
                    $teams[] = $team;
                }
                $stmtTeams->close();

                $project['teams'] = $teams;
                echo json_encode($project);
            } else {
                http_response_code(404);
                echo json_encode(["error" => "Project not found"]);
            }
        } else {
            $sql = "
                SELECT 
                    p.*, 
                    GROUP_CONCAT(pt.team_id) AS teamIds
                FROM NewProjects p
                LEFT JOIN ProjectTeams pt ON p.id = pt.project_id
                GROUP BY p.id
            ";
            $result = $conn->query($sql);
            $projects = [];
            while ($row = $result->fetch_assoc()) {
                $row['teamIds'] = $row['teamIds'] ? array_map('intval', explode(',', $row['teamIds'])) : [];
                $projects[] = $row;
            }
            echo json_encode($projects);
        }
        break;


    case 'POST':
    // Required fields validation
    if (!isset($input['name']) || !isset($input['location']) || !isset($input['isActive'])) {
        http_response_code(400);
        echo json_encode(["error" => "Missing required fields: name, location, or isActive"]);
        exit;
    }

    $name = $input['name'];
    $description = $input['description'] ?? null; // ✅ raw string (can be HTML/LONGTEXT)
    $location = $input['location'];
    $isActive = $input['isActive'] ? 1 : 0; 
    $start_date = $input['start_date'] ?? null;
    $end_date = $input['end_date'] ?? null;
    $latitude = $input['Latitude'] ?? null;
    $longitude = $input['Longitude'] ?? null;
    $status = $input['status'] ?? null;
    $created_at = date('Y-m-d H:i:s');
    $updated_at = $created_at;

    $stmt = $conn->prepare("
        INSERT INTO NewProjects 
        (name, description, location, isActive, start_date, end_date, created_at, updated_at, Latitude, Longitude, status) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");

    $stmt->bind_param(
        "sssissssdds",
        $name,
        $description,
        $location,
        $isActive,
        $start_date,
        $end_date,
        $created_at,
        $updated_at,
        $latitude,
        $longitude,
        $status
    );


        if ($stmt->execute()) {
            $projectId = $stmt->insert_id;
            $stmt->close();

            // Insert teams if provided
            if (!empty($input['teams']) && is_array($input['teams'])) {
                $stmtTeams = $conn->prepare("INSERT INTO ProjectTeams (project_id, team_id) VALUES (?, ?)");
                foreach ($input['teams'] as $teamId) {
                    $tid = intval($teamId);
                    $stmtTeams->bind_param("ii", $projectId, $tid);
                    $stmtTeams->execute();
                }
                $stmtTeams->close();
            }

            http_response_code(201);
            echo json_encode(["message" => "Project created", "id" => $projectId]);
        } else {
            http_response_code(500);
            echo json_encode(["error" => "Failed to create project: " . $stmt->error]);
            $stmt->close();
        }
        break;

    case 'PUT':
    if (!isset($input['id'])) {
        http_response_code(400);
        echo json_encode(["success" => false, "error" => "Missing project id"]);
        exit;
    }
    $id = intval($input['id']);

    // Get editor username for notifications
    $editor_username = $_SERVER['HTTP_X_USERNAME'] ?? "Unknown User";

    // Update project fields only if present
    $fields = [];
    $params = [];
    $types = "";

    $fieldsMap = [
        "name" => "s",
        "description" => "s",
        "location" => "s",
        "isActive" => "i",
        "start_date" => "s",
        "end_date" => "s",
        "Latitude" => "d",
        "Longitude" => "d",
        "status" => "s"
    ];

    foreach ($fieldsMap as $field => $type) {
        if (array_key_exists($field, $input)) {
            $fields[] = "$field = ?";
            if ($field === "isActive") {
                $params[] = $input[$field] ? 1 : 0;
            } else {
                $params[] = $input[$field];
            }
            $types .= $type;
        }
    }

    // Always update updated_at if there are fields
    if (!empty($fields)) {
        $fields[] = "updated_at = ?";
        $params[] = date('Y-m-d H:i:s');
        $types .= "s";

        $sql = "UPDATE NewProjects SET " . implode(", ", $fields) . " WHERE id = ?";
        $params[] = $id;
        $types .= "i";

        $stmt = $conn->prepare($sql);
        if ($stmt === false) {
            http_response_code(500);
            echo json_encode(["success" => false, "error" => "Prepare failed: " . $conn->error]);
            exit;
        }

        $bind_names[] = $types;
        foreach ($params as $k => $p) {
            $bind_names[] = &$params[$k];
        }
        call_user_func_array([$stmt, 'bind_param'], $bind_names);
        $stmt->execute();
        $stmt->close();
    }

    // --------------------
    // 🔔 HANDLE TEAM UPDATES WITH NOTIFICATIONS
    // --------------------
    if (!empty($input['teams']) && is_array($input['teams'])) {
        // Get current teams before update
        $stmtOldTeams = $conn->prepare("SELECT team_id FROM ProjectTeams WHERE project_id = ?");
        $stmtOldTeams->bind_param("i", $id);
        $stmtOldTeams->execute();
        $oldTeamsResult = $stmtOldTeams->get_result();
        $oldTeamIds = [];
        while ($row = $oldTeamsResult->fetch_assoc()) {
            $oldTeamIds[] = (int)$row['team_id'];
        }
        $stmtOldTeams->close();

        // Get project name for notifications
        $stmtProject = $conn->prepare("SELECT name FROM NewProjects WHERE id = ?");
        $stmtProject->bind_param("i", $id);
        $stmtProject->execute();
        $projectResult = $stmtProject->get_result()->fetch_assoc();
        $projectName = $projectResult['name'] ?? "Project";
        $stmtProject->close();

        // Normalize new team IDs
        $newTeamIds = array_map('intval', $input['teams']);

        // Find newly added teams (not in old list)
        $addedTeamIds = array_diff($newTeamIds, $oldTeamIds);

        // Remove old teams
        $stmtDel = $conn->prepare("DELETE FROM ProjectTeams WHERE project_id = ?");
        $stmtDel->bind_param("i", $id);
        $stmtDel->execute();
        $stmtDel->close();

        // Insert new teams
        $stmtTeams = $conn->prepare("INSERT INTO ProjectTeams (project_id, team_id) VALUES (?, ?)");
        foreach ($newTeamIds as $tid) {
            $stmtTeams->bind_param("ii", $id, $tid);
            $stmtTeams->execute();
        }
        $stmtTeams->close();

        // 🔔 Send notifications to newly added teams
        $notificationCount = 0;
        if (!empty($addedTeamIds)) {
            $notificationCount = notifyProjectAssignment(
                $conn,
                $id,
                $projectName,
                array_values($addedTeamIds), // Ensure array is re-indexed
                $editor_username
            );

            error_log("[Project Updated] Project #$id '$projectName' - Sent $notificationCount notifications to " . count($addedTeamIds) . " newly added team(s)");
        }

        echo json_encode([
            "success" => true, 
            "message" => "Project updated",
            "notifications_sent" => $notificationCount
        ]);
    } else {
        echo json_encode(["success" => true, "message" => "Project updated"]);
    }
    break;

    case 'DELETE':
        $id = null;
        if (isset($_GET['id'])) {
            $id = intval($_GET['id']);
        } elseif (isset($input['id'])) {
            $id = intval($input['id']);
        }

        if (!$id) {
            http_response_code(400);
            echo json_encode(["error" => "Missing project id"]);
            exit;
        }

        // Also delete linked teams before deleting project to maintain referential integrity
        $stmtDelTeams = $conn->prepare("DELETE FROM ProjectTeams WHERE project_id = ?");
        $stmtDelTeams->bind_param("i", $id);
        $stmtDelTeams->execute();
        $stmtDelTeams->close();

        $stmt = $conn->prepare("DELETE FROM NewProjects WHERE id = ?");
        $stmt->bind_param("i", $id);
        if ($stmt->execute()) {
            if ($stmt->affected_rows > 0) {
                echo json_encode(["message" => "Project deleted"]);
            } else {
                http_response_code(404);
                echo json_encode(["error" => "Project not found"]);
            }
        } else {
            http_response_code(500);
            echo json_encode(["error" => "Failed to delete project: " . $stmt->error]);
        }
        $stmt->close();
        break;

    default:
        http_response_code(405);
        echo json_encode(["error" => "Method not allowed"]);
        break;
}

$conn->close();
?>