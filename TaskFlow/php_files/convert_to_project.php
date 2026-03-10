<?php
// convert_to_project.php
include_once 'cors.php';
include_once 'db_connection.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['success'=>false,'message'=>'Method not allowed']);
  exit;
}

/* ===============================
   NEW: get logged-in user
================================ */
$created_by = intval($_SERVER['HTTP_X_USER_ID'] ?? 0);
if ($created_by <= 0) {
  http_response_code(401);
  echo json_encode(['success'=>false,'message'=>'Not authenticated']);
  exit;
}

/* ===============================
   Existing logic (unchanged)
================================ */
$offer_id   = isset($_POST['offer_id']) ? (int)$_POST['offer_id'] : 0;
if ($offer_id <= 0) { http_response_code(400); echo json_encode(['success'=>false,'message'=>'offer_id required']); exit; }

/* Optional project fields */
$name        = isset($_POST['name']) ? trim($_POST['name']) : null;
$description = isset($_POST['description']) ? trim($_POST['description']) : null;
$customer_id = isset($_POST['customer_id']) && $_POST['customer_id'] !== '' ? (int)$_POST['customer_id'] : null;
$location    = isset($_POST['location']) ? trim($_POST['location']) : null;
$status      = isset($_POST['status']) && $_POST['status'] !== '' ? trim($_POST['status']) : 'Pending';
$isActive    = isset($_POST['isActive']) ? (int)!!$_POST['isActive'] : 1;
$start_date  = isset($_POST['start_date']) && $_POST['start_date'] !== '' ? $_POST['start_date'] : null;
$end_date    = isset($_POST['end_date']) && $_POST['end_date'] !== '' ? $_POST['end_date'] : null;
$Latitude    = isset($_POST['Latitude']) && $_POST['Latitude'] !== '' ? $_POST['Latitude'] : null;
$Longitude   = isset($_POST['Longitude']) && $_POST['Longitude'] !== '' ? $_POST['Longitude'] : null;

/* Optional: team ids array */
$team_ids = [];
if (isset($_POST['team_ids']) && is_array($_POST['team_ids'])) {
  foreach ($_POST['team_ids'] as $tid) {
    $tid = (int)$tid;
    if ($tid > 0) $team_ids[] = $tid;
  }
}

mysqli_report(MYSQLI_REPORT_OFF);

try {
  if (!$conn->begin_transaction()) throw new Exception('Failed to begin transaction: '.$conn->error);

  // Lock the offer
  $stmt = $conn->prepare("SELECT id, title, notes, customer_id, is_locked, converted_project_id FROM offers_min WHERE id = ? FOR UPDATE");
  if (!$stmt) throw new Exception('Prepare failed: '.$conn->error);
  $stmt->bind_param("i", $offer_id);
  if (!$stmt->execute()) throw new Exception('Execute failed: '.$stmt->error);
  $offer = $stmt->get_result()->fetch_assoc();
  $stmt->close();

  if (!$offer) throw new Exception('Offer not found');

  if ((int)$offer['is_locked'] === 1 && !empty($offer['converted_project_id'])) {
    $conn->commit();
    echo json_encode(['success'=>true,'message'=>'Offer already converted','project_id'=>(int)$offer['converted_project_id']]);
    exit;
  }

  // Defaults from offer if not supplied
  if (!$name)        $name = $offer['title'];
  if (!$description) $description = $offer['notes'] ?: null;
  if (!$customer_id) $customer_id = !empty($offer['customer_id']) ? (int)$offer['customer_id'] : null;

  /* ===============================
     UPDATED INSERT (created_by)
  ================================ */
  $stmt = $conn->prepare("
    INSERT INTO NewProjects
      (name, description, general_plan_attachment, location, isActive, start_date, end_date, status, customer_id, Latitude, Longitude, created_by, created_at, updated_at)
    VALUES
      (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
  ");
  if (!$stmt) throw new Exception('Prepare failed: '.$conn->error);

  $stmt->bind_param(
    "sssisssiddi",
    $name,
    $description,
    $location,
    $isActive,
    $start_date,
    $end_date,
    $status,
    $customer_id,
    $Latitude,
    $Longitude,
    $created_by
  );

  if (!$stmt->execute()) throw new Exception('Insert project failed: '.$stmt->error);
  $project_id = (int)$stmt->insert_id;
  $stmt->close();

  // Optional: link teams
  if (!empty($team_ids)) {
    $stmt = $conn->prepare("INSERT INTO ProjectTeams (project_id, team_id) VALUES (?, ?)");
    if (!$stmt) throw new Exception('Prepare team insert failed: '.$conn->error);
    foreach ($team_ids as $tid) {
      $stmt->bind_param("ii", $project_id, $tid);
      if (!$stmt->execute()) throw new Exception('Team link failed: '.$stmt->error);
    }
    $stmt->close();
  }

  // Mark offer converted + lock
  $stmt = $conn->prepare("UPDATE offers_min SET converted_project_id = ?, is_locked = 1 WHERE id = ?");
  if (!$stmt) throw new Exception('Prepare failed: '.$conn->error);
  $stmt->bind_param("ii", $project_id, $offer_id);
  if (!$stmt->execute()) throw new Exception('Update offer failed: '.$stmt->error);
  $stmt->close();

  if (!$conn->commit()) throw new Exception('Commit failed: '.$conn->error);

  echo json_encode(['success'=>true,'project_id'=>$project_id]);

} catch (Exception $e) {
  @$conn->rollback();
  http_response_code(400);
  echo json_encode(['success'=>false,'message'=>$e->getMessage()]);
}
