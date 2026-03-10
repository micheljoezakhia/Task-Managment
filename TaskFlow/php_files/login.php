<?php
require_once 'cors.php';

// Stop here if preflight request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once 'db_connection.php';

// Get raw input
$rawInput = file_get_contents("php://input");
$data = json_decode($rawInput);

// Check input validity
if (!$data || !isset($data->username) || !isset($data->password)) {
    echo json_encode([
        "success" => false,
        "message" => "Invalid input"
    ]);
    exit();
}

// Sanitize inputs
$user = $conn->real_escape_string($data->username);
$pass = $conn->real_escape_string($data->password);

// Query user
$sql = "SELECT *, can_issue_ptw FROM Users WHERE username='$user' LIMIT 1";
$result = $conn->query($sql);

if ($result && $result->num_rows === 1) {
    $row = $result->fetch_assoc();

    // Plain text password check
    if ($row['password'] === $pass) {

        // Get list of team IDs where user is a leader
        $teamsLed = [];
        $sqlTeamsLed = "SELECT team_id FROM UserTeams WHERE user_id = {$row['id']} AND is_leader = 1";
        $resultTeamsLed = $conn->query($sqlTeamsLed);
        if ($resultTeamsLed && $resultTeamsLed->num_rows > 0) {
            while ($teamRow = $resultTeamsLed->fetch_assoc()) {
                $teamsLed[] = intval($teamRow['team_id']);
            }
        }

        // Get all team IDs the user belongs to
        $teamIds = [];
        $sqlAllTeams = "SELECT team_id FROM UserTeams WHERE user_id = {$row['id']}";
        $resultAllTeams = $conn->query($sqlAllTeams);
        if ($resultAllTeams && $resultAllTeams->num_rows > 0) {
            while ($teamRow = $resultAllTeams->fetch_assoc()) {
                $teamIds[] = intval($teamRow['team_id']);
            }
        }

        echo json_encode([
            "success" => true,
            "user_id" => $row['id'],
            "username" => $row['username'],
            "is_admin" => $row['is_admin'],
            "teams_led" => $teamsLed,
            "team_ids" => $teamIds,
            "can_issue_ptw" => intval($row['can_issue_ptw']) // dynamic value from DB
        ]);
        exit();
    } else {
        echo json_encode(["success" => false, "message" => "Invalid password"]);
        exit();
    }
} else {
    echo json_encode(["success" => false, "message" => "User not found"]);
    exit();
}

$conn->close();
