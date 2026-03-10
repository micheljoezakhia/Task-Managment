<?php
require_once 'cors.php';
require_once 'db_connection.php';
header("Content-Type: application/json");

/**
 * Returns active users who belong to a specific team (default team_id = 8).
 * INPUT (optional JSON):
 *   { "teamId": 8 }
 * OUTPUT:
 *   { "drivers": [ { "id": 3, "username": "mike" }, ... ] }
 */

try {
    $raw = file_get_contents("php://input");
    $data = json_decode($raw, true);
    $teamId = isset($data['teamId']) ? (int)$data['teamId'] : 8; // default to 8

    // Only active users, joined via UserTeams, unique users
    $sql = "
      SELECT DISTINCT u.id, u.username
      FROM Users u
      INNER JOIN UserTeams ut ON ut.user_id = u.id
      WHERE ut.team_id = ?
        AND u.is_active = 1
      ORDER BY u.username ASC
    ";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param("i", $teamId);
    $stmt->execute();
    $res = $stmt->get_result();

    $drivers = [];
    while ($row = $res->fetch_assoc()) {
        $drivers[] = ["id" => (int)$row["id"], "username" => $row["username"]];
    }
    $stmt->close();
    echo json_encode(["drivers" => $drivers]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(["error" => "Failed to fetch drivers: ".$e->getMessage()]);
} finally {
    $conn->close();
}
