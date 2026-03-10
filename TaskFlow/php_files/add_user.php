<?php
include_once 'cors.php';
include_once 'db_connection.php';

// Decode JSON input
$data = json_decode(file_get_contents('php://input'), true);

$user_name = $data['username'] ?? '';
$user_password = $data['password'] ?? '';
$teams = $data['teams'] ?? [];

if (empty($user_name) || empty($user_password)) {
    http_response_code(400);
    echo json_encode(["error" => "Username and password are required."]);
    exit;
}

if (!is_array($teams) || count($teams) === 0) {
    http_response_code(400);
    echo json_encode(["error" => "At least one team must be assigned."]);
    exit;
}

$conn->begin_transaction();

try {
    $stmt = $conn->prepare("INSERT INTO Users (username, password) VALUES (?, ?)");
    $stmt->bind_param("ss", $user_name, $user_password);
    $stmt->execute();
    $user_id = $stmt->insert_id;
    $stmt->close();

    $stmt = $conn->prepare("INSERT INTO UserTeams (user_id, team_id, is_leader) VALUES (?, ?, ?)");
    foreach ($teams as $team) {
        $team_id = intval($team['team_id']);
        $is_leader = !empty($team['is_leader']) ? 1 : 0;
        $stmt->bind_param("iii", $user_id, $team_id, $is_leader);
        $stmt->execute();
    }
    $stmt->close();

    $conn->commit();

    echo json_encode([
        "success" => true,
        "user_id" => $user_id,
        "message" => "User created and assigned to teams successfully."
    ]);
} catch (Exception $e) {
    $conn->rollback();
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "error" => "Failed to create user: " . $e->getMessage()
    ]);
}

$conn->close();
