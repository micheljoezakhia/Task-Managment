<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

// Validate team_id
$team_id = isset($_GET['team_id']) ? intval($_GET['team_id']) : 0;
if ($team_id <= 0) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "error" => "Invalid team_id"
    ]);
    exit;
}

try {
    $sql = "
        SELECT 
            ut.user_id,
            u.username,
            ut.team_id,
            t.name AS team_name,
            ut.is_leader
        FROM UserTeams ut
        JOIN Users u ON ut.user_id = u.id
        JOIN Teams t ON ut.team_id = t.id
        WHERE ut.team_id = ? AND u.is_active = 1
        ORDER BY u.username
    ";

    $stmt = $conn->prepare($sql);
    if (!$stmt) throw new Exception($conn->error);

    $stmt->bind_param("i", $team_id);
    $stmt->execute();

    $result = $stmt->get_result();
    $userTeams = $result->fetch_all(MYSQLI_ASSOC);

    echo json_encode([
        "success" => true,
        "user_teams" => $userTeams
    ]);

    $stmt->close();
    $conn->close();

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "error" => $e->getMessage()
    ]);
    exit;
}
