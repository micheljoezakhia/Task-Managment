<?php
header('Content-Type: application/json');
require_once 'cors.php';
require_once 'db_connection.php';

$data = json_decode(file_get_contents('php://input'), true);

$aftersales_id = $data['aftersales_id'] ?? null;

if (!$aftersales_id) {
  echo json_encode(['success' => false, 'error' => 'Missing aftersales_id']);
  exit;
}

$allowedStatuses = ['Pending','In Progress','Completed','Cancelled'];

$customer_id = $data['customer_id'] ?? null;
$project_id  = $data['project_id'] ?? null;
$description = $data['description'] ?? null;
$start_date  = $data['start_date'] ?? null;
$end_date    = $data['end_date'] ?? null;
$status      = $data['status'] ?? null;

// Basic status validation if provided
if ($status !== null && !in_array($status, $allowedStatuses, true)) {
  echo json_encode(['success' => false, 'error' => 'Invalid status']);
  exit;
}

try {
  $conn->begin_transaction();

  // Update all editable fields (can be null)
  $sql = "
    UPDATE AfterSales
    SET
      customer_id = ?,
      project_id = ?,
      description = ?,
      start_date = ?,
      end_date = ?,
      status = ?,
      updated_at = NOW()
    WHERE id = ?
  ";

  $stmt = $conn->prepare($sql);
  if (!$stmt) throw new Exception($conn->error);

  // bind_param doesn't support null w/out care; we still bind as strings/ints and pass null safely
  // customer_id/project_id are ints but can be null -> bind as "i" still works if variable is null in mysqli
  $stmt->bind_param(
    "iissssi",
    $customer_id,
    $project_id,
    $description,
    $start_date,
    $end_date,
    $status,
    $aftersales_id
  );

  if (!$stmt->execute()) throw new Exception($stmt->error);
  $stmt->close();

  $conn->commit();
  echo json_encode(['success' => true]);
  exit;

} catch (Exception $e) {
  $conn->rollback();
  echo json_encode(['success' => false, 'error' => $e->getMessage()]);
  exit;
}
