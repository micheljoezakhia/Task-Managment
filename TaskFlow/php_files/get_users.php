<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Optional team_id filter
$teamId = isset($_GET['team_id']) ? intval($_GET['team_id']) : null;

$users = [];

if ($teamId) {
    error_log("get_users.php called with team_id = $teamId");
    $stmt = $conn->prepare("
        SELECT u.id, u.username, u.is_admin
        FROM Users u
        INNER JOIN UserTeams ut ON u.id = ut.user_id
        WHERE ut.team_id = ? AND u.is_active = 1
        ORDER BY u.username ASC
    ");
    $stmt->bind_param("i", $teamId);
} else {
    error_log("get_users.php called without team_id");
    $stmt = $conn->prepare("
        SELECT id, username, is_admin
        FROM Users
        WHERE is_active = 1
        ORDER BY username ASC
    ");
}

if ($stmt->execute()) {
    $result = $stmt->get_result();

    while ($row = $result->fetch_assoc()) {
        $userId = (int)$row['id'];

        $teamsStmt = $conn->prepare("
            SELECT ut.team_id, ut.is_leader, t.name AS name
            FROM UserTeams ut
            LEFT JOIN Teams t ON ut.team_id = t.id
            WHERE ut.user_id = ?
        ");
        $teamsStmt->bind_param("i", $userId);
        $teamsStmt->execute();
        $teamsResult = $teamsStmt->get_result();

        $teams = [];
        while ($teamRow = $teamsResult->fetch_assoc()) {
            $teams[] = $teamRow;
        }

        $row['teams'] = $teams;
        $users[] = $row;

        $teamsStmt->close();
    }
    error_log("Users fetched: " . count($users));
    $stmt->close();
}

echo json_encode([
    "users" => $users,
    "debug" => [
        "team_id" => $teamId,
        "user_count" => count($users),
        "usernames" => array_map(fn($u) => $u['username'], $users),
    ],
]);

$conn->close();
exit;
