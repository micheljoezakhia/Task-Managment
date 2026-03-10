<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Get parent_id from query parameters, if any
$parent_id = isset($_GET['parent_id']) ? $_GET['parent_id'] : null;

if ($parent_id === null || strtolower($parent_id) === 'null' || $parent_id === '') {
    // Get main categories (level 1, parent_id IS NULL)
    $query = "SELECT id, name FROM categories WHERE parent_id IS NULL ORDER BY name";
    $stmt = $conn->prepare($query);
} else {
    // Get child categories with given parent_id
    $query = "SELECT id, name FROM categories WHERE parent_id = ? ORDER BY name";
    $stmt = $conn->prepare($query);
    $stmt->bind_param("i", $parent_id);
}

$stmt->execute();
$result = $stmt->get_result();

$categories = [];
while ($row = $result->fetch_assoc()) {
    $categories[] = $row;
}

echo json_encode($categories);

$stmt->close();
$conn->close();
