<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

$name = trim($_GET['name'] ?? '');

if ($name === '') {
    echo json_encode(["exists" => false]);
    exit;
}

$stmt = $conn->prepare("SELECT id, name FROM Products WHERE name LIKE ? LIMIT 1");
$like = "%" . $name . "%";
$stmt->bind_param("s", $like);
$stmt->execute();
$result = $stmt->get_result();

if ($row = $result->fetch_assoc()) {
    echo json_encode(["exists" => true, "match" => $row["name"]]);
} else {
    echo json_encode(["exists" => false]);
}
