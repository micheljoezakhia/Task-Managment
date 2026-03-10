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

// 2. Parse JSON body
$input = json_decode(file_get_contents('php://input'), true);

$lat = $input['lat'] ?? null;
$lng = $input['lng'] ?? null;
$accuracy = $input['accuracy'] ?? null;
$note = $input['note'] ?? null;

// ❗ ENFORCE location
if (
  !is_numeric($lat) ||
  !is_numeric($lng) ||
  !is_numeric($accuracy)
) {
  http_response_code(400);
  echo json_encode([
    'success' => false,
    'message' => 'Location is required to clock in'
  ]);
  exit;
}

// 3. Check if already clocked in
$checkStmt = $conn->prepare("
  SELECT id
  FROM Attendance
  WHERE user_id = ?
    AND clock_out IS NULL
  LIMIT 1
");

$checkStmt->bind_param("i", $userId);
$checkStmt->execute();
$checkResult = $checkStmt->get_result();

if ($checkResult->num_rows > 0) {
  http_response_code(400);
  echo json_encode([
    'success' => false,
    'message' => 'User is already clocked in'
  ]);
  exit;
}

// 4. Insert attendance record
$insertStmt = $conn->prepare("
  INSERT INTO Attendance
  (user_id, clock_in, clock_in_lat, clock_in_lng, clock_in_accuracy_m, note)
  VALUES (?, NOW(), ?, ?, ?, ?)
");

$insertStmt->bind_param(
  "iddis",
  $userId,
  $lat,
  $lng,
  $accuracy,
  $note
);

if ($insertStmt->execute()) {
  echo json_encode([
    'success' => true,
    'message' => 'Clock-in successful',
    'attendance_id' => $insertStmt->insert_id
  ]);
} else {
  http_response_code(500);
  echo json_encode([
    'success' => false,
    'message' => 'Failed to clock in'
  ]);
}
