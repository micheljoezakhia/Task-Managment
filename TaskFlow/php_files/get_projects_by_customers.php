<?php

require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

// Get customer_id from query string
$customer_id = isset($_GET['customer_id']) ? intval($_GET['customer_id']) : 0;

if (!$customer_id) {
    echo json_encode([]);
    exit;
}

// Prepare SQL: select projects for this customer, include customer_name for ProjectCard
$sql = "
    SELECT p.*, c.name AS customer_name
    FROM NewProjects p
    LEFT JOIN Customers c ON p.customer_id = c.id
    WHERE p.customer_id = ?
    ORDER BY p.start_date DESC
";

// Prepare and execute statement
$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $customer_id);
$stmt->execute();
$result = $stmt->get_result();

$projects = [];
if ($result && $result->num_rows > 0) {
    while ($row = $result->fetch_assoc()) {
        $projects[] = $row;
    }
}

// Return JSON
echo json_encode($projects);

$conn->close();
?>
