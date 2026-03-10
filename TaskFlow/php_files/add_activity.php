<?php
include_once 'cors.php';
include_once 'db_connection.php';


// Example for POST data and insertion:
$data = json_decode(file_get_contents("php://input"), true);

if (!isset($data['name']) || empty(trim($data['name']))) {
    http_response_code(400);
    echo json_encode(["error" => "Activity name is required."]);
    exit();
}

$activityName = $conn->real_escape_string(trim($data['name']));

// Check if activity exists
$sql = "SELECT id FROM Activity WHERE name = '$activityName'";
$result = $conn->query($sql);
if ($result && $result->num_rows > 0) {
    http_response_code(409);
    echo json_encode(["error" => "Activity already exists."]);
    exit();
}

// Insert new activity
$sql = "INSERT INTO Activity (name) VALUES ('$activityName')";
if ($conn->query($sql) === TRUE) {
    http_response_code(201);
    echo json_encode(["message" => "Activity added successfully.", "id" => $conn->insert_id]);
} else {
    http_response_code(500);
    echo json_encode(["error" => "Database error: " . $conn->error]);
}

$conn->close();
?>
