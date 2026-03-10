<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Ensure correct encoding for Arabic output
header('Content-Type: application/json; charset=utf-8');

// Query all activities (include Arabic column)
$sql = "SELECT id, name, name_ar FROM Activity ORDER BY name ASC";
$result = $conn->query($sql);

$activities = [];
if ($result) {
    while ($row = $result->fetch_assoc()) {
        // Optionally ensure null values are empty strings
        $activities[] = [
            "id" => $row["id"],
            "name" => $row["name"],
            "name_ar" => $row["name_ar"] ?? ""
        ];
    }
}

echo json_encode($activities, JSON_UNESCAPED_UNICODE);

$conn->close();
