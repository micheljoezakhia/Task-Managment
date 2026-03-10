<?php
require_once 'cors.php';
require_once 'db_connection.php';
header('Content-Type: application/json');

// 1. Auth
$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;

if (!$userId) {
  http_response_code(401);
  echo json_encode([
    'success' => false,
    'message' => 'Unauthorized'
  ]);
  exit;
}
$input = json_decode(file_get_contents('php://input'), true);

$lat = $input['lat'] ?? null;
$lng = $input['lng'] ?? null;
$accuracy = $input['accuracy'] ?? null;

// ❗ ENFORCE location
if (
  !is_numeric($lat) ||
  !is_numeric($lng) ||
  !is_numeric($accuracy)
) {
  http_response_code(400);
  echo json_encode([
    'success' => false,
    'message' => 'Location is required to clock out'
  ]);
  exit;
}


// 3. Find open attendance record
$findStmt = $conn->prepare("
  SELECT id
  FROM Attendance
  WHERE user_id = ?
    AND clock_out IS NULL
  ORDER BY clock_in DESC
  LIMIT 1
");

$findStmt->bind_param("i", $userId);
$findStmt->execute();
$result = $findStmt->get_result();

if (!$row = $result->fetch_assoc()) {
  http_response_code(400);
  echo json_encode([
    'success' => false,
    'message' => 'User is not clocked in'
  ]);
  exit;
}

$attendanceId = (int)$row['id'];

// 4. Update record (clock out)
$updateStmt = $conn->prepare("
  UPDATE Attendance
  SET
    clock_out = NOW(),
    clock_out_lat = ?,
    clock_out_lng = ?,
    clock_out_accuracy_m = ?
  WHERE id = ?
");

$updateStmt->bind_param(
  "ddii",
  $lat,
  $lng,
  $accuracy,
  $attendanceId
);

if ($updateStmt->execute()) {
  echo json_encode([
    'success' => true,
    'message' => 'Clock-out successful',
    'attendance_id' => $attendanceId
  ]);
} else {
  http_response_code(500);
  echo json_encode([
    'success' => false,
    'message' => 'Failed to clock out'
  ]);
}
