<?php
require_once 'cors.php';
require_once 'db_connection.php';

$result = $conn->query("SELECT * FROM Trainings ORDER BY name ASC");

$trainings = [];
while ($row = $result->fetch_assoc()) {
    $trainings[] = $row;
}

echo json_encode(['trainings' => $trainings]);
$conn->close();
