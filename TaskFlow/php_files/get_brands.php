<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Get unique brand names (case-insensitive)
$sql = "SELECT DISTINCT UPPER(brand) AS brand_name FROM Products ORDER BY brand_name ASC";
$result = $conn->query($sql);

$brands = [];
if ($result) {
    while ($row = $result->fetch_assoc()) {
        $brands[] = $row["brand_name"];
    }
}

echo json_encode($brands);
$conn->close();
