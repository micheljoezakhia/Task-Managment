<?php
header('Content-Type: application/json');
require_once 'cors.php';
require_once 'db_connection.php';

try {
    $teams = [];

    $result = $conn->query("SELECT id, name FROM Teams ORDER BY name");
    if ($result) {
        while ($row = $result->fetch_assoc()) {
            $teams[] = $row;
        }
    }

    echo json_encode($teams); // Returns an array of teams
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => $e->getMessage()]);
}

$conn->close();
