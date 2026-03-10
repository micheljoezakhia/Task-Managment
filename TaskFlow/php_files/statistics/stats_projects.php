<?php
require_once '../cors.php';
require_once '../db_connection.php';

header("Content-Type: application/json");

/* ----------------------------------------
   Total projects
---------------------------------------- */
$totalStmt = $conn->query("
  SELECT COUNT(*) AS total
  FROM NewProjects
");
$totalRow = $totalStmt->fetch_assoc();

/* ----------------------------------------
   Projects by status
---------------------------------------- */
$statusStmt = $conn->query("
  SELECT 
    status,
    COUNT(*) AS count
  FROM NewProjects
  GROUP BY status
");

$byStatus = [
  "Pending" => 0,
  "Negotiations" => 0,
  "Won" => 0,
  "Completed" => 0,
  "Lost" => 0,
];

while ($row = $statusStmt->fetch_assoc()) {
  if (isset($byStatus[$row['status']])) {
    $byStatus[$row['status']] = (int)$row['count'];
  }
}

echo json_encode([
  "success" => true,
  "data" => [
    "total" => (int)$totalRow['total'],
    "by_status" => $byStatus
  ]
]);
