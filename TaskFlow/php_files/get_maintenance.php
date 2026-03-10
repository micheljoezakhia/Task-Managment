<?php
require_once 'cors.php';
require_once 'db_connection.php';

$car_id = isset($_GET['car_id']) ? intval($_GET['car_id']) : 0;

if (!$car_id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing car_id parameter."]);
    exit();
}

$query = "
SELECT 
    m.id,
    m.car_id,
    m.category_id,
    c.name AS category_name,
    m.quantity,
    m.amount_paid,
    m.mileage,
    m.maintenance_date,
    m.notes
FROM 
    car_maintenance m
LEFT JOIN 
    categories c ON m.category_id = c.id
WHERE 
    m.car_id = ?
ORDER BY 
    m.maintenance_date DESC
";

$stmt = $conn->prepare($query);
$stmt->bind_param("i", $car_id);
$stmt->execute();
$result = $stmt->get_result();

$logs = [];
while ($row = $result->fetch_assoc()) {
    $logs[] = $row;
}

echo json_encode($logs);

$stmt->close();
$conn->close();
?>
