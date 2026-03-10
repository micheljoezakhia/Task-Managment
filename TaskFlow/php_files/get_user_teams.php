<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

try {
    // Prepare SQL query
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
    WHERE u.is_active = 1
    ORDER BY t.name, u.username
";

    $result = $conn->query($sql);

    if (!$result) {
        throw new Exception("Query failed: " . $conn->error);
    }

    $userTeams = [];
    while ($row = $result->fetch_assoc()) {
        $userTeams[] = $row;
    }

    echo json_encode([
        "success" => true,
        "user_teams" => $userTeams
    ]);

} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "error" => $e->getMessage()
    ]);
}
