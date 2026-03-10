<?php
// delete_lead.php
include_once 'cors.php';
include_once 'db_connection.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['success' => false, 'message' => 'Method not allowed']);
  exit;
}

$offer_id = null;
$force = false;

if (isset($_POST['offer_id'])) {
  $offer_id = (int)$_POST['offer_id'];
  $force = !empty($_POST['force']) && (int)$_POST['force'] === 1;
} else {
  $raw = file_get_contents('php://input');
  if ($raw) {
    $j = json_decode($raw, true);
    if (isset($j['offer_id'])) $offer_id = (int)$j['offer_id'];
    if (!empty($j['force'])) $force = (int)$j['force'] === 1;
  }
}

if ($offer_id <= 0) {
  http_response_code(400);
  echo json_encode(['success' => false, 'message' => 'offer_id required']);
  exit;
}

$headerUserId  = !empty($_SERVER['HTTP_X_USER_ID']) ? (int)$_SERVER['HTTP_X_USER_ID'] : null;
$headerUserRole = !empty($_SERVER['HTTP_X_USER_ROLE']) ? strtolower(trim($_SERVER['HTTP_X_USER_ROLE'])) : 'user';
$isAdmin = ($headerUserRole === 'admin');

mysqli_report(MYSQLI_REPORT_OFF);
if (!$conn->begin_transaction()) {
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => 'Failed to begin transaction: '.$conn->error]);
  exit;
}

try {
  $stmt = $conn->prepare("SELECT id, attachment_path, is_locked, converted_project_id, created_by
                          FROM offers_min
                          WHERE id = ? FOR UPDATE");
  if (!$stmt) throw new Exception('Prepare failed: '.$conn->error);
  $stmt->bind_param("i", $offer_id);
  if (!$stmt->execute()) throw new Exception('Execute failed: '.$stmt->error);
  $res = $stmt->get_result();
  $offer = $res->fetch_assoc();
  $stmt->close();

  if (!$offer) {
    $conn->rollback();
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Offer not found']);
    exit;
  }

  $createdBy = isset($offer['created_by']) ? (int)$offer['created_by'] : null;

  if (!$isAdmin) {
    if ($createdBy === null || $headerUserId === null || $createdBy !== $headerUserId) {
      $conn->rollback();
      http_response_code(403);
      echo json_encode(['success' => false, 'message' => 'Not allowed to delete this offer']);
      exit;
    }
  }

  $isLocked = (int)$offer['is_locked'] === 1;
  if ($isLocked) {
    if (!($isAdmin && $force)) {
      $conn->rollback();
      http_response_code(409);
      echo json_encode([
        'success' => false,
        'message' => 'Offer already converted; deletion blocked (admin can pass force=1).',
        'project_id' => (int)($offer['converted_project_id'] ?? 0),
      ]);
      exit;
    }
  }

  $attachmentPath = $offer['attachment_path'] ?? '';
  $fileDeleted = null;
  if ($attachmentPath) {
    $relative = ltrim($attachmentPath, '/\\');
    $full = realpath(__DIR__ . DIRECTORY_SEPARATOR . $relative);
    $uploadsRoot = realpath(__DIR__ . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'leads');

    if ($full && $uploadsRoot && strpos($full, $uploadsRoot) === 0) {
      if (file_exists($full)) {
        $fileDeleted = @unlink($full);
      } else {
        $fileDeleted = true; // nothing to delete
      }
    } else {
      // Path outside uploads/leads: do NOT unlink; proceed with DB delete
      $fileDeleted = false;
    }
  }

  // Delete DB row
  $stmt = $conn->prepare("DELETE FROM offers_min WHERE id = ?");
  if (!$stmt) throw new Exception('Prepare failed: '.$conn->error);
  $stmt->bind_param("i", $offer_id);
  if (!$stmt->execute()) throw new Exception('Delete failed: '.$stmt->error);
  $stmt->close();

  if (!$conn->commit()) throw new Exception('Commit failed: '.$conn->error);

  echo json_encode([
    'success' => true,
    'deleted_id' => $offer_id,
    'file_deleted' => $fileDeleted,
  ]);
} catch (Exception $e) {
  @$conn->rollback();
  http_response_code(500);
  echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
