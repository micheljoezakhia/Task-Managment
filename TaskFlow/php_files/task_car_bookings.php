<?php
include_once 'cors.php';
include_once 'db_connection.php';
header('Content-Type: application/json');

$method = $_SERVER['REQUEST_METHOD'];

// ----------------------------
// 1️⃣  BATCH GET HANDLER
// ----------------------------
if ($method === 'GET' && isset($_GET['task_ids'])) {
  $idsRaw = trim($_GET['task_ids']);
  $ids = array_filter(array_map('intval', explode(',', $idsRaw)));

  if (empty($ids)) {
    echo json_encode(['rows' => []]);
    exit;
  }

  $placeholders = implode(',', array_fill(0, count($ids), '?'));
  $types = str_repeat('i', count($ids));

  // If multiple bookings per task, select the *latest* one per task_id
  $sql = "
    SELECT t.task_id, t.status
    FROM order_car t
    INNER JOIN (
      SELECT task_id, MAX(id) AS latest_id
      FROM order_car
      WHERE task_id IN ($placeholders)
      GROUP BY task_id
    ) latest ON latest.latest_id = t.id
  ";

  $stmt = $conn->prepare($sql);
  $stmt->bind_param($types, ...$ids);
  $stmt->execute();
  $res = $stmt->get_result();

  $rows = [];
  while ($row = $res->fetch_assoc()) {
    $rows[] = [
      'task_id' => (string)$row['task_id'],
      'status'  => $row['status'] ?? null,
    ];
  }

  echo json_encode(['rows' => $rows]);
  $conn->close();
  exit;
}

// ----------------------------
// 2️⃣  SINGLE-TASK POST HANDLER
// ----------------------------
$input = json_decode(file_get_contents('php://input'), true) ?? [];
$taskId = isset($input['task_id']) ? (int)$input['task_id'] : 0;

if ($taskId <= 0) {
  echo json_encode(['success' => false, 'error' => 'Invalid task_id']);
  exit;
}

/* Return all bookings for this task, newest first */
$sql = "
  SELECT
    oc.id          AS booking_id,
    oc.car_id,
    c.name         AS car_name,
    c.brand        AS car_brand,
    c.number       AS car_number,
    c.vehicle_type AS car_vehicle_type,
    oc.start_date,
    oc.end_date,
    oc.status,
    oc.username,
    oc.driver_id,
    u.username     AS driver_username,
    oc.project,
    oc.timestamp   AS created_at,

    /* 👇 NEW: latest mileage for this car */
    (
      SELECT cm.mileage
      FROM car_mileage cm
      WHERE cm.car_id = c.id
      ORDER BY cm.log_date DESC, cm.id DESC
      LIMIT 1
    ) AS latest_mileage,
    (
      SELECT cm.log_date
      FROM car_mileage cm
      WHERE cm.car_id = c.id
      ORDER BY cm.log_date DESC, cm.id DESC
      LIMIT 1
    ) AS latest_mileage_date

  FROM order_car oc
  LEFT JOIN cars  c ON c.id = oc.car_id
  LEFT JOIN Users u ON u.id = oc.driver_id
  WHERE oc.task_id = ?
  ORDER BY oc.start_date DESC, oc.id DESC
";


$stmt = $conn->prepare($sql);
$stmt->bind_param('i', $taskId);
$stmt->execute();
$res = $stmt->get_result();

$items = [];
while ($row = $res->fetch_assoc()) $items[] = $row;

echo json_encode(['success' => true, 'items' => $items]);
$conn->close();
