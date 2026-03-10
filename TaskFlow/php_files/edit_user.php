<?php
require_once 'cors.php';
require_once 'db_connection.php';

$data = json_decode(file_get_contents("php://input"), true);
$id = $data['id'] ?? null;
$username = $data['username'] ?? '';
$password = $data['password'] ?? null;
$teams = $data['teams'] ?? [];

if (!$id || !$username || !is_array($teams)) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields."]);
    exit;
}

$conn->begin_transaction();
try {
    if ($password) {
        $stmt = $conn->prepare("UPDATE Users SET username=?, password=? WHERE id=?");
        $stmt->bind_param("ssi", $username, $password, $id);
    } else {
        $stmt = $conn->prepare("UPDATE Users SET username=? WHERE id=?");
        $stmt->bind_param("si", $username, $id);
    }
    $stmt->execute();
    $stmt->close();

    // Delete existing team assignments
    $stmt = $conn->prepare("DELETE FROM UserTeams WHERE user_id=?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $stmt->close();

    // Insert new team assignments
    $stmt = $conn->prepare("INSERT INTO UserTeams (user_id, team_id, is_leader) VALUES (?, ?, ?)");
    foreach ($teams as $team) {
        $team_id = intval($team['team_id']);
        $is_leader = !empty($team['is_leader']) ? 1 : 0;
        $stmt->bind_param("iii", $id, $team_id, $is_leader);
        $stmt->execute();
    }
    $stmt->close();

    $conn->commit();
    echo json_encode(["success" => true]);
} catch (Exception $e) {
    $conn->rollback();
    echo json_encode(["success" => false, "error" => $e->getMessage()]);
}
