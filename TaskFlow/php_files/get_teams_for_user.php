<?php
header('Content-Type: application/json');
require_once 'cors.php';
require_once 'db_connection.php';

try {
    $teams = [];

    // Get user_id from query param
    $user_id = isset($_GET['user_id']) ? intval($_GET['user_id']) : null;

    if (!$user_id) {
        http_response_code(400);
        echo json_encode(["error" => "user_id is required"]);
        exit;
    }

    // Fetch user's teams + teams accessible via TeamAccessMatrix
    $sql = "
        SELECT DISTINCT t.id, t.name
        FROM Teams t
        JOIN UserTeams ut ON ut.team_id = t.id
        WHERE ut.user_id = ?

        UNION

        SELECT DISTINCT t2.id, t2.name
        FROM Teams t2
        JOIN TeamAccessMatrix tam ON tam.can_assign_to_team_id = t2.id
        JOIN UserTeams ut2 ON ut2.team_id = tam.team_id
        WHERE ut2.user_id = ?
        ORDER BY name
    ";

    $stmt = $conn->prepare($sql);
    $stmt->bind_param('ii', $user_id, $user_id);
    $stmt->execute();
    $result = $stmt->get_result();

    while ($row = $result->fetch_assoc()) {
        $teams[] = [
            'id' => (int)$row['id'],
            'name' => $row['name']
        ];
    }

    echo json_encode([
        'success' => true,
        'teams' => $teams
    ]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
}

$conn->close();
