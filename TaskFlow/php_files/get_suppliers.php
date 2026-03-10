<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

try {
    $stmt = $conn->prepare("SELECT id, name, email, phone, address FROM Suppliers ORDER BY name ASC");
    $stmt->execute();
    $result = $stmt->get_result();
    
    echo json_encode([
        "success" => true,
        "data" => $result->fetch_all(MYSQLI_ASSOC)
    ]);
} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}
