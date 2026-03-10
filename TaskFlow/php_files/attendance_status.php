<?php
require_once 'cors.php';
require_once 'db_connection.php';
header('Content-Type: application/json');

// 1. Get user ID from headers
$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;

if (!$userId) {
  http_response_code(401);
  echo json_encode([
    'success' => false,
    'message' => 'Unauthorized: missing user ID'
  ]);
  exit;
}

// 2. Find open attendance record
$stmt = $conn->prepare("
  SELECT id, clock_in
  FROM Attendance
  WHERE user_id = ?
    AND clock_out IS NULL
  ORDER BY clock_in DESC
  LIMIT 1
");

$stmt->bind_param("i", $userId);
$stmt->execute();
$result = $stmt->get_result();

if ($row = $result->fetch_assoc()) {
  // User is clocked in
  echo json_encode([
    'success' => true,
    'clockedIn' => true,
    'attendance' => [
      'id' => (int)$row['id'],
      'clock_in' => $row['clock_in'],
    ]
  ]);
} else {
  // User is NOT clocked in
  echo json_encode([
    'success' => true,
    'clockedIn' => false
  ]);
}
