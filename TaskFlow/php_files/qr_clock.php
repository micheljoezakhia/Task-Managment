<?php
require_once 'cors.php';
require_once 'db_connection.php';
header('Content-Type: application/json');

// 1. Auth check
$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;

if (!$userId) {
  http_response_code(401);
  echo json_encode([
    'success' => false,
    'message' => 'Unauthorized - Please log in first',
    'requires_login' => true
  ]);
  exit;
}

// 2. Parse input
$input = json_decode(file_get_contents('php://input'), true);
$locationHash = $input['location_hash'] ?? null;

if (!$locationHash) {
  http_response_code(400);
  echo json_encode([
    'success' => false,
    'message' => 'Invalid QR code'
  ]);
  exit;
}

// 3. Verify location exists and is active
$locationStmt = $conn->prepare("
  SELECT id, location_name, latitude, longitude
  FROM AttendanceLocations
  WHERE qr_code_hash = ? AND is_active = 1
  LIMIT 1
");

$locationStmt->bind_param("s", $locationHash);
$locationStmt->execute();
$locationResult = $locationStmt->get_result();

if (!$location = $locationResult->fetch_assoc()) {
  http_response_code(400);
  echo json_encode([
    'success' => false,
    'message' => 'Invalid or inactive QR code'
  ]);
  exit;
}

$locationId = (int)$location['id'];
$locationName = $location['location_name'];

// 4. Check if user is already clocked in
$checkStmt = $conn->prepare("
  SELECT id, location_id, clock_in
  FROM Attendance
  WHERE user_id = ? AND clock_out IS NULL
  ORDER BY clock_in DESC
  LIMIT 1
");

$checkStmt->bind_param("i", $userId);
$checkStmt->execute();
$checkResult = $checkStmt->get_result();

if ($existingRecord = $checkResult->fetch_assoc()) {
  // User is clocked in → CLOCK OUT
  $attendanceId = (int)$existingRecord['id'];
  
  $updateStmt = $conn->prepare("
    UPDATE Attendance
    SET
      clock_out = NOW(),
      clock_out_lat = ?,
      clock_out_lng = ?
    WHERE id = ?
  ");
  
  $updateStmt->bind_param(
    "ddi",
    $location['latitude'],
    $location['longitude'],
    $attendanceId
  );
  
  if ($updateStmt->execute()) {
    echo json_encode([
      'success' => true,
      'action' => 'clock_out',
      'message' => "Clocked out at {$locationName}",
      'attendance_id' => $attendanceId,
      'location' => $locationName
    ]);
  } else {
    http_response_code(500);
    echo json_encode([
      'success' => false,
      'message' => 'Failed to clock out'
    ]);
  }
} else {
  // User is NOT clocked in → CLOCK IN
  $insertStmt = $conn->prepare("
    INSERT INTO Attendance
    (user_id, location_id, clock_method, clock_in, clock_in_lat, clock_in_lng)
    VALUES (?, ?, 'qr_code', NOW(), ?, ?)
  ");
  
  $insertStmt->bind_param(
    "iidd",
    $userId,
    $locationId,
    $location['latitude'],
    $location['longitude']
  );
  
  if ($insertStmt->execute()) {
    echo json_encode([
      'success' => true,
      'action' => 'clock_in',
      'message' => "Clocked in at {$locationName}",
      'attendance_id' => $insertStmt->insert_id,
      'location' => $locationName
    ]);
  } else {
    http_response_code(500);
    echo json_encode([
      'success' => false,
      'message' => 'Failed to clock in'
    ]);
  }
}
?>