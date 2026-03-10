<?php

require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

$sql = "SELECT id, name, email, phone, address, created_at FROM Customers ORDER BY created_at DESC";

$result = $conn->query($sql);

$customers = [];

if ($result && $result->num_rows > 0) {
    while ($row = $result->fetch_assoc()) {
        $customers[] = $row;
    }
}

echo json_encode($customers);

$conn->close();
?>
