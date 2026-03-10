<?php
require_once 'cors.php';
require_once 'db_connection.php';

if (isset($_GET['team_id']) && intval($_GET['team_id']) > 0) {
    $team_id = intval($_GET['team_id']);
    $stmt = $conn->prepare(
        "SELECT id, name, team_id 
         FROM TaskTemplates 
         WHERE team_id = ? 
         ORDER BY name ASC"
    );
    $stmt->bind_param("i", $team_id);
} else {
    $stmt = $conn->prepare(
        "SELECT id, name, team_id 
         FROM TaskTemplates 
         ORDER BY name ASC"
    );
}

$stmt->execute();
$result = $stmt->get_result();

$templates = [];
while ($row = $result->fetch_assoc()) {
    $templates[] = $row;
}

echo json_encode(["templates" => $templates]);

$stmt->close();
$conn->close();
