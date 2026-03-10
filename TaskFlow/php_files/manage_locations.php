<?php
require_once 'cors.php';
require_once 'db_connection.php';
header('Content-Type: application/json');

// Admin only
$userRole = $_SERVER['HTTP_X_USER_ROLE'] ?? null;

if ($userRole !== 'admin') {
  http_response_code(403);
  echo json_encode(['success' => false, 'message' => 'Admin access required']);
  exit;
}

$method = $_SERVER['REQUEST_METHOD'];

// GET - List all ACTIVE locations
if ($method === 'GET') {
  $stmt = $conn->prepare("
    SELECT id, location_name, latitude, longitude, 
           qr_code_hash, is_active, created_at
    FROM AttendanceLocations
    WHERE is_active = 1
    ORDER BY location_name
  ");
  
  $stmt->execute();
  $result = $stmt->get_result();
  
  $locations = [];
  while ($row = $result->fetch_assoc()) {
    $locations[] = $row;
  }
  
  echo json_encode([
    'success' => true,
    'locations' => $locations
  ]);
  exit;
}

// POST - Create new location
if ($method === 'POST') {
  $input = json_decode(file_get_contents('php://input'), true);
  
  $name = $input['location_name'] ?? null;
  $lat = $input['latitude'] ?? null;
  $lng = $input['longitude'] ?? null;
  
  if (!$name) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Location name required']);
    exit;
  }
  
  // Generate unique hash for QR code
  $hash = bin2hex(random_bytes(16));
  
  $stmt = $conn->prepare("
    INSERT INTO AttendanceLocations
    (location_name, latitude, longitude, qr_code_hash)
    VALUES (?, ?, ?, ?)
  ");
  
  $stmt->bind_param("sdds", $name, $lat, $lng, $hash);
  
  if ($stmt->execute()) {
    echo json_encode([
      'success' => true,
      'message' => 'Location created',
      'location_id' => $stmt->insert_id,
      'qr_code_hash' => $hash
    ]);
  } else {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to create location']);
  }
  exit;
}

// DELETE - Soft delete location
if ($method === 'DELETE') {
  $input = json_decode(file_get_contents('php://input'), true);
  $locationId = $input['location_id'] ?? null;
  
  if (!$locationId) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Location ID required']);
    exit;
  }
  
  $stmt = $conn->prepare("
    UPDATE AttendanceLocations
    SET is_active = 0
    WHERE id = ?
  ");
  
  $stmt->bind_param("i", $locationId);
  
  if ($stmt->execute()) {
    echo json_encode([
      'success' => true,
      'message' => 'Location deleted successfully'
    ]);
  } else {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Failed to delete location']);
  }
  exit;
}

// Method not allowed
http_response_code(405);
echo json_encode(['success' => false, 'message' => 'Method not allowed']);
?>