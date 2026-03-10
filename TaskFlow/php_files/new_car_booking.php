<?php
require_once 'cors.php';
require_once 'db_connection.php';
header("Content-Type: application/json");

function bad($m){ http_response_code(400); echo json_encode(["status"=>"error","message"=>$m]); exit(); }

$data = json_decode(file_get_contents("php://input"), true);

// required
foreach (['car_id','project','startDate','endDate','username'] as $f) {
  if (!isset($data[$f]) || $data[$f] === '') bad("Missing required fields: $f");
}

$carId    = (int)$data['car_id'];
$project  = trim($data['project']);
$username = trim($data['username']);

// optional
$driverId = (isset($data['driver_id']) && $data['driver_id'] !== '') ? (int)$data['driver_id'] : null;

// NEW: optional task_id
$taskId = (isset($data['task_id']) && $data['task_id'] !== '') ? (int)$data['task_id'] : null;

/** ✨ CHANGE 1: Always force Pending on user submit (ignore incoming status) */
$status = 'Pending';

// Extract YYYY-MM-DD
function toDateOnly($s){
  if (preg_match('/^\d{4}-\d{2}-\d{2}/', (string)$s, $m)) return $m[0];
  return null;
}
$startDate = toDateOnly($data['startDate']);
$endDate   = toDateOnly($data['endDate']);
if (!$startDate || !$endDate) bad("Invalid date format");
if ($endDate < $startDate) bad("End date must be on/after start date");

/** (Recommended) Validate task exists if provided */
if ($taskId !== null) {
  $chk = $conn->prepare("SELECT 1 FROM Tasks WHERE id = ? LIMIT 1");
  $chk->bind_param("i", $taskId);
  $chk->execute();
  $res = $chk->get_result();
  if ($res->num_rows === 0) {
    $taskId = null; // or: bad("Invalid task_id");
  }
  $chk->close();
}

/** Overlap check — Pending & Confirmed block */
$check = $conn->prepare("
  SELECT id
  FROM order_car
  WHERE car_id = ?
    AND status IN ('Pending','Confirmed')
    AND start_date <= ? AND end_date >= ?
  LIMIT 1
");
$check->bind_param("iss", $carId, $endDate, $startDate);
$check->execute();
$conflictResult = $check->get_result();
if ($conflictResult->num_rows > 0) {
  echo json_encode(["status" => "error", "message" => "Car is already booked for these dates"]);
  $check->close();
  $conn->close();
  exit();
}
$check->close();

/** ✨ CHANGE 2: Insert row (now includes optional task_id) */
$insert = $conn->prepare("
  INSERT INTO order_car (car_id, start_date, end_date, project, status, username, driver_id, task_id)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
");
$insert->bind_param("isssssii", $carId, $startDate, $endDate, $project, $status, $username, $driverId, $taskId);

if ($insert->execute()) {
  echo json_encode([
    "status" => "success",
    /** ✨ CHANGE 3: Message reflects approval flow */
    "message" => "Booking submitted as Pending for Logistics approval",
    "booking_id" => $insert->insert_id
  ]);
} else {
  echo json_encode(["status" => "error", "message" => "Failed to save booking: " . $conn->error]);
}

$insert->close();
$conn->close();
