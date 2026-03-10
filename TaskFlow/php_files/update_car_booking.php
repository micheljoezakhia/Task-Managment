<?php
require_once 'cors.php';
require_once 'db_connection.php'; // defines $conn (mysqli)
header('Content-Type: application/json');

$input  = json_decode(file_get_contents('php://input'), true) ?? [];
$id     = isset($input['id']) ? (int)$input['id'] : 0;
$action = $input['action'] ?? '';

$car_id = array_key_exists('car_id', $input) && $input['car_id'] !== null && $input['car_id'] !== ''
  ? (int)$input['car_id']
  : null;
$start  = $input['startDate'] ?? null;
$end    = $input['endDate'] ?? null;

/** NEW: tri-state task_id
 * - not provided  => leave unchanged
 * - provided null/"" => set to NULL (clear)
 * - provided int  => set to that task id (validated)
 */
$taskIdProvided = array_key_exists('task_id', $input);
$taskId = null;
if ($taskIdProvided) {
  $taskId = ($input['task_id'] === '' || $input['task_id'] === null) ? null : (int)$input['task_id'];
}

if (!$id || !$action) {
  echo json_encode(['status' => 'error', 'message' => 'Bad request']);
  exit;
}

// Start a transaction (so SELECT ... FOR UPDATE + updates are atomic)
$conn->begin_transaction(MYSQLI_TRANS_START_READ_WRITE);

// Load current row FOR UPDATE
$stmt = $conn->prepare("SELECT * FROM order_car WHERE id = ? FOR UPDATE");
$stmt->bind_param("i", $id);
$stmt->execute();
$res = $stmt->get_result();
$cur = $res->fetch_assoc();
$stmt->close();

if (!$cur) {
  $conn->rollback();
  echo json_encode(['status' => 'error', 'message' => 'Not found']);
  exit;
}

// If a non-null taskId was provided, ensure it exists (avoid FK error)
if ($taskIdProvided && $taskId !== null) {
  $chk = $conn->prepare("SELECT 1 FROM Tasks WHERE id = ? LIMIT 1");
  $chk->bind_param("i", $taskId);
  $chk->execute();
  $r = $chk->get_result();
  $ok = $r->num_rows > 0;
  $chk->close();
  if (!$ok) {
    $conn->rollback();
    echo json_encode(['status' => 'error', 'message' => 'Invalid task_id']);
    exit;
  }
}

// Overlap helper (Pending + Confirmed block)
function overlaps_mysqli(mysqli $conn, int $carId, string $start, string $end, int $excludeId): bool {
  $sql = "
    SELECT COUNT(*) AS n
    FROM order_car
    WHERE car_id = ?
      AND status IN ('Pending','Confirmed')
      AND NOT (? < start_date OR ? > end_date)
      AND id <> ?
  ";
  $s = $conn->prepare($sql);
  // placeholders: carId, end, start, excludeId
  $s->bind_param("issi", $carId, $end, $start, $excludeId);
  $s->execute();
  $r = $s->get_result();
  $row = $r->fetch_assoc();
  $s->close();
  return (int)($row['n'] ?? 0) > 0;
}

if ($action === 'approve') {
  // Approve as-is (dates/car unchanged)
  $curCar   = (int)$cur['car_id'];
  $curStart = $cur['start_date'];
  $curEnd   = $cur['end_date'];

  if (overlaps_mysqli($conn, $curCar, $curStart, $curEnd, $id)) {
    $conn->rollback();
    echo json_encode(['status' => 'error', 'message' => 'Conflict: dates no longer available']);
    exit;
  }

  if ($taskIdProvided) {
    // Update status + task_id
    $u = $conn->prepare("UPDATE order_car SET status='Confirmed', task_id=? WHERE id=?");
    // bind null as NULL is OK with 'i' when var is PHP null
    $u->bind_param("ii", $taskId, $id);
  } else {
    // Keep existing task_id
    $u = $conn->prepare("UPDATE order_car SET status='Confirmed' WHERE id=?");
    $u->bind_param("i", $id);
  }

  $u->execute();
  $u->close();

  $conn->commit();
  echo json_encode(['status' => 'success']);
  exit;
}

if ($action === 'approve_with_changes') {
  $newCar   = $car_id !== null ? $car_id : (int)$cur['car_id'];
  $newStart = $start ?: $cur['start_date'];
  $newEnd   = $end   ?: $cur['end_date'];

  if ($newEnd < $newStart) {
    $conn->rollback();
    echo json_encode(['status' => 'error', 'message' => 'End before start']);
    exit;
  }

  if (overlaps_mysqli($conn, $newCar, $newStart, $newEnd, $id)) {
    $conn->rollback();
    echo json_encode(['status' => 'error', 'message' => 'Conflict after changes']);
    exit;
  }

  if ($taskIdProvided) {
    // Update car/dates/status AND task_id
    $u = $conn->prepare("UPDATE order_car SET car_id=?, start_date=?, end_date=?, task_id=?, status='Confirmed' WHERE id=?");
    // types: i s s i i
    $u->bind_param("issii", $newCar, $newStart, $newEnd, $taskId, $id);
  } else {
    // Update car/dates/status only
    $u = $conn->prepare("UPDATE order_car SET car_id=?, start_date=?, end_date=?, status='Confirmed' WHERE id=?");
    // types: i s s i
    $u->bind_param("issi", $newCar, $newStart, $newEnd, $id);
  }

  $u->execute();
  $u->close();

  $conn->commit();
  echo json_encode(['status' => 'success']);
  exit;
}

if ($action === 'cancel') {
  if ($taskIdProvided) {
    // If you also want to allow task relink/clear while cancelling, include it here:
    $u = $conn->prepare("UPDATE order_car SET status='Cancelled', task_id=? WHERE id=?");
    $u->bind_param("ii", $taskId, $id);
  } else {
    $u = $conn->prepare("UPDATE order_car SET status='Cancelled' WHERE id=?");
    $u->bind_param("i", $id);
  }

  $u->execute();
  $u->close();

  $conn->commit();
  echo json_encode(['status' => 'success']);
  exit;
}

// Unknown action
$conn->rollback();
echo json_encode(['status' => 'error', 'message' => 'Unknown action']);
