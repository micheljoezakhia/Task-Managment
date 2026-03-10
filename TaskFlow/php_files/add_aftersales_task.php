<?php
header('Content-Type: application/json');
require_once 'cors.php';
require_once 'db_connection.php';

$data = json_decode(file_get_contents('php://input'), true);

$aftersales_id = $data['aftersales_id'] ?? null;
$template_id   = $data['template_id'] ?? null;
$assigned_to_user_id = $data['assigned_to_user_id'] ?? null;
$start_date    = $data['start_date'] ?? null;
$end_date      = $data['end_date'] ?? null;
$status        = $data['status'] ?? 'Not Started'; // ✅ Changed default from 'Pending' to 'Not Started'
$description   = $data['description'] ?? null; // optional task description

if (!$aftersales_id || !$template_id || !$assigned_to_user_id) {
  echo json_encode(['success' => false, 'error' => 'Missing aftersales_id, template_id, or assigned_to_user_id']);
  exit;
}

// ✅ Updated to match Tasks table ENUM: 'Not Started', 'In Progress', 'Completed'
$allowedStatuses = ['Not Started', 'In Progress', 'Completed'];
if (!in_array($status, $allowedStatuses, true)) {
  echo json_encode(['success' => false, 'error' => 'Invalid status. Must be: Not Started, In Progress, or Completed']);
  exit;
}

try {
  $conn->begin_transaction();

  // Get project_id from AfterSales
  $stmt = $conn->prepare("SELECT project_id, description FROM AfterSales WHERE id = ? LIMIT 1");
  if (!$stmt) throw new Exception($conn->error);
  $stmt->bind_param("i", $aftersales_id);
  if (!$stmt->execute()) throw new Exception($stmt->error);
  $res = $stmt->get_result();
  $row = $res->fetch_assoc();
  $stmt->close();

  if (!$row) throw new Exception("AfterSales case not found.");
  
  $project_id = $row['project_id'];
  if (!$project_id) throw new Exception("AfterSales project_id is missing.");

  // If no explicit description, default to AfterSales description (matches your creation logic)
  if ($description === null) {
    $description = $row['description'] ?? '';
  }

  // Insert Task
  $stmtTask = $conn->prepare("
    INSERT INTO Tasks
      (template_id, project_id, description, status, start_date, due_date, assigned_to_user_id)
    VALUES
      (?, ?, ?, ?, ?, ?, ?)
  ");
  if (!$stmtTask) throw new Exception($conn->error);
  
  $stmtTask->bind_param(
    "iissssi",
    $template_id,
    $project_id,
    $description,
    $status,
    $start_date,
    $end_date,
    $assigned_to_user_id
  );
  
  if (!$stmtTask->execute()) throw new Exception($stmtTask->error);
  $task_id = $stmtTask->insert_id;
  $stmtTask->close();

  // Link to AfterSalesTasks
  $stmtLink = $conn->prepare("INSERT INTO AfterSalesTasks (aftersales_id, task_id) VALUES (?, ?)");
  if (!$stmtLink) throw new Exception($conn->error);
  $stmtLink->bind_param("ii", $aftersales_id, $task_id);
  if (!$stmtLink->execute()) throw new Exception($stmtLink->error);
  $stmtLink->close();

  // Bump parent updated_at
  $stmtUp = $conn->prepare("UPDATE AfterSales SET updated_at = NOW() WHERE id = ?");
  if (!$stmtUp) throw new Exception($conn->error);
  $stmtUp->bind_param("i", $aftersales_id);
  if (!$stmtUp->execute()) throw new Exception($stmtUp->error);
  $stmtUp->close();

  $conn->commit();

  echo json_encode([
    'success' => true,
    'task_id' => $task_id
  ]);
  exit;

} catch (Exception $e) {
  $conn->rollback();
  echo json_encode(['success' => false, 'error' => $e->getMessage()]);
  exit;
}
?>