<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function ok($data = []) { echo json_encode(['success'=>true] + $data); exit; }
function err($msg, $code=400){ http_response_code($code); echo json_encode(['success'=>false,'error'=>$msg]); exit; }

$action = $_GET['action'] ?? $_POST['action'] ?? '';

if ($action === 'list') {
  $task_id = intval($_GET['task_id'] ?? 0);
  if (!$task_id) err('Missing task_id');
  $sql = "SELECT tpl.id, tpl.task_id, tpl.product_id, tpl.serial_text,
                 p.name AS product_name
          FROM task_product_links tpl
          LEFT JOIN Products p ON p.id = tpl.product_id
          WHERE tpl.task_id = ?
          ORDER BY tpl.id ASC";
  $stmt = $conn->prepare($sql);
  $stmt->bind_param('i', $task_id);
  $stmt->execute();
  $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
  $stmt->close();
  ok(['items'=>$rows]);
}

if ($action === 'attach') {
  $task_id    = intval($_POST['task_id'] ?? 0);
  $product_id = isset($_POST['product_id']) && $_POST['product_id'] !== '' ? intval($_POST['product_id']) : null;
  $serial     = trim($_POST['serial'] ?? '');

  if (!$task_id) err('Missing task_id');
  if (!$serial)  err('Serial is required');

  // OPTIONAL: ensure task belongs to After-Sales team (team_id = 16)
  $q = "SELECT tt.team_id FROM Tasks t LEFT JOIN TaskTemplates tt ON tt.id = t.template_id WHERE t.id = ?";
  $s = $conn->prepare($q);
  $s->bind_param('i', $task_id);
  $s->execute();
  $r = $s->get_result()->fetch_assoc();
  $s->close();
  if (!$r) err('Task not found', 404);
  if (intval($r['team_id']) !== 16) err('Only After-Sales tasks can attach products', 403);

  // INSERT one row (multi-product support)
  $sql = "INSERT INTO task_product_links (task_id, product_id, serial_text, created_by)
          VALUES (?, ?, ?, ?)";
  $stmt = $conn->prepare($sql);
  // $current_user_id = get_current_user_id(); // set from auth/session
  $current_user_id = 0; // fallback if no auth system yet
  if ($product_id) {
    $stmt->bind_param('iisi', $task_id, $product_id, $serial, $current_user_id);
  } else {
    // NULL product_id
    $null = null;
    $stmt->bind_param('iisi', $task_id, $null, $serial, $current_user_id);
  }
  $ok = $stmt->execute();
  if (!$ok) err('DB error: '.$stmt->error, 500);
  $insert_id = $stmt->insert_id;
  $stmt->close();

  // Return the inserted row hydrated
  $q2 = "SELECT tpl.id, tpl.task_id, tpl.product_id, tpl.serial_text, p.name AS product_name
         FROM task_product_links tpl
         LEFT JOIN Products p ON p.id = tpl.product_id
         WHERE tpl.id = ?";
  $s2 = $conn->prepare($q2);
  $s2->bind_param('i', $insert_id);
  $s2->execute();
  $row = $s2->get_result()->fetch_assoc();
  $s2->close();

  ok(['item'=>$row]);
}

if ($action === 'detach') {
  $id = intval($_POST['id'] ?? 0);         // link row id
  $task_id = intval($_POST['task_id'] ?? 0); // optional: for extra safety
  if (!$id) err('Missing id');

  // Optional: permission & After-Sales check like above

  $sql = "DELETE FROM task_product_links WHERE id = ?";
  $stmt = $conn->prepare($sql);
  $stmt->bind_param('i', $id);
  $stmt->execute();
  if ($stmt->errno) err('DB error: '.$stmt->error, 500);
  $stmt->close();
  ok();
}

err('Unknown action', 404);
