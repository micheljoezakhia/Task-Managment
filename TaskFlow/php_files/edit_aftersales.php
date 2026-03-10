<?php
header('Content-Type: application/json');
require_once 'cors.php';
require_once 'db_connection.php';

$data = json_decode(file_get_contents('php://input'), true);

$aftersales_id = $data['aftersales_id'] ?? null;
$task_id       = $data['task_id'] ?? null;
$status        = $data['status'] ?? null;

if (!$aftersales_id || !$status) {
  echo json_encode(['success' => false, 'error' => 'Missing aftersales_id or status']);
  exit;
}

$allowedStatuses = ['Pending','In Progress','Completed','Cancelled'];
if (!in_array($status, $allowedStatuses, true)) {
  echo json_encode(['success' => false, 'error' => 'Invalid status']);
  exit;
}

try {
  // Wrap in transaction so all updates move together
  $conn->begin_transaction();

  if ($task_id) {
    // Update task status + stamp status_changed_at only when the status actually changed
    $sql = "
      UPDATE Tasks t
      JOIN AfterSalesTasks ast ON t.id = ast.task_id
      SET
        t.status = ?,
        ast.status_changed_at = CASE
          WHEN t.status <> ? THEN NOW()
          ELSE ast.status_changed_at
        END,
        ast.updated_at = NOW()
      WHERE ast.aftersales_id = ? AND t.id = ?
    ";
    $stmt = $conn->prepare($sql);
    if (!$stmt) { throw new Exception($conn->error); }
    $stmt->bind_param('ssii', $status, $status, $aftersales_id, $task_id);
    if (!$stmt->execute()) { throw new Exception($stmt->error); }
    $stmt->close();

    // Bump parent case updated_at
    $stmt = $conn->prepare("UPDATE AfterSales SET updated_at = NOW() WHERE id = ?");
    if (!$stmt) { throw new Exception($conn->error); }
    $stmt->bind_param('i', $aftersales_id);
    if (!$stmt->execute()) { throw new Exception($stmt->error); }
    $stmt->close();

    // Read back the status_changed_at to return to the client
    $sql = "SELECT ast.status_changed_at
            FROM AfterSalesTasks ast
            WHERE ast.aftersales_id = ? AND ast.task_id = ?";
    $stmt = $conn->prepare($sql);
    if (!$stmt) { throw new Exception($conn->error); }
    $stmt->bind_param('ii', $aftersales_id, $task_id);
    if (!$stmt->execute()) { throw new Exception($stmt->error); }
    $result = $stmt->get_result();
    $row = $result->fetch_assoc();
    $stmt->close();

    $conn->commit();
    echo json_encode([
      'success' => true,
      'status_changed_at' => $row['status_changed_at'] ?? null
    ]);
    exit;

  } else {
    // Update AfterSales status only + bump updated_at
    $sql = "UPDATE AfterSales SET status = ?, updated_at = NOW() WHERE id = ?";
    $stmt = $conn->prepare($sql);
    if (!$stmt) { throw new Exception($conn->error); }
    $stmt->bind_param('si', $status, $aftersales_id);
    if (!$stmt->execute()) { throw new Exception($stmt->error); }
    $stmt->close();

    $conn->commit();
    echo json_encode(['success' => true]);
    exit;
  }

} catch (Exception $e) {
  if ($conn->errno === 0) { $conn->rollback(); }
  echo json_encode(['success' => false, 'error' => $e->getMessage()]);
  exit;
}
