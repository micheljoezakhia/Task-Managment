<?php
require_once 'cors.php';
require_once 'db_connection.php';

$today = date("Y-m-d");
$nextWeek = date("Y-m-d", strtotime("+7 days"));

// 1. Projects Summary
$sql_projects = "SELECT
    COUNT(*) as total,
    SUM(isActive) as active,
    SUM(CASE WHEN end_date < '$today' AND isActive = 1 THEN 1 ELSE 0 END) as overdue,
    SUM(CASE WHEN start_date BETWEEN '$today' AND '$nextWeek' THEN 1 ELSE 0 END) as startingSoon
  FROM NewProjects";

$projectsRes = $conn->query($sql_projects);
$projectsSummary = $projectsRes ? $projectsRes->fetch_assoc() : null;

// 2. Tasks Summary
$sql_tasks = "SELECT
    COUNT(*) as total,
    SUM(CASE WHEN due_date = '$today' AND status != 'Completed' THEN 1 ELSE 0 END) as dueToday,
    SUM(CASE WHEN due_date < '$today' AND status != 'Completed' THEN 1 ELSE 0 END) as overdue,
    SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) as inProgress,
    SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as Completed
  FROM Tasks";

$tasksRes = $conn->query($sql_tasks);
$tasksSummary = $tasksRes ? $tasksRes->fetch_assoc() : null;

// 3. Cars Summary - just total cars since no booked info
$sql_cars = "SELECT COUNT(*) as total FROM cars";
$carsRes = $conn->query($sql_cars);
$carsSummary = $carsRes ? $carsRes->fetch_assoc() : null;

// 4. Orders Summary
$sql_orders = "SELECT
    COUNT(*) as total,
    SUM(CASE WHEN order_date = '$today' THEN 1 ELSE 0 END) as placedToday
  FROM orders";

$ordersRes = $conn->query($sql_orders);
$ordersSummary = $ordersRes ? $ordersRes->fetch_assoc() : null;

// Final response
$response = [
    "projects" => $projectsSummary ?: new stdClass(),
    "tasks" => $tasksSummary ?: new stdClass(),
    "cars" => $carsSummary ?: new stdClass(),
    "orders" => $ordersSummary ?: new stdClass(),
];

echo json_encode($response);

$conn->close();
?>