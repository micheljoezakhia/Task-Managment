<?php
// add_leads.php
include_once 'cors.php';
include_once 'db_connection.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  echo json_encode(['success' => false, 'message' => 'Method not allowed']);
  exit;
}

$title       = isset($_POST['title']) ? trim($_POST['title']) : '';
$customer_id = isset($_POST['customer_id']) && $_POST['customer_id'] !== '' ? (int)$_POST['customer_id'] : null;
$notes       = isset($_POST['notes']) ? trim($_POST['notes']) : null;

/* NEW: created_by — from POST (preferred) or from auth header */
$created_by = null;
if (isset($_POST['created_by']) && $_POST['created_by'] !== '') {
  $created_by = (int)$_POST['created_by'];
} elseif (!empty($_SERVER['HTTP_X_USER_ID'])) {
  $created_by = (int)$_SERVER['HTTP_X_USER_ID'];
}

/* NEW: price (decimal) and offer_type (varchar) */
$price_raw   = isset($_POST['price']) ? trim($_POST['price']) : null;         // allow "" => NULL
$offer_type  = isset($_POST['offer_type']) ? trim($_POST['offer_type']) : null; // allow "" => NULL

// Normalize price: accept "12,345.50" or "12345,50" -> "12345.50"
$price = null;
if ($price_raw !== null && $price_raw !== '') {
  $p = str_replace(',', '.', $price_raw);                     // turn comma decimal to dot
  $p = preg_replace('/[^\d.]/', '', $p);                      // keep digits + dot
  if ($p === '' || !is_numeric($p)) {
    http_response_code(422);
    echo json_encode(['success'=>false,'message'=>'Invalid price']);
    exit;
  }
  $price = (float)$p;
}
if ($offer_type === '') $offer_type = null;

if ($title === '') {
  http_response_code(422);
  echo json_encode(['success'=>false,'message'=>'Title is required']);
  exit;
}
if (!isset($_FILES['file']) || empty($_FILES['file']['tmp_name'])) {
  http_response_code(422);
  echo json_encode(['success'=>false,'message'=>'Attachment (file) is required']);
  exit;
}

$relativeFolder = 'uploads/leads';
$uploadDir = __DIR__ . '/' . $relativeFolder;
if (!is_dir($uploadDir) && !mkdir($uploadDir, 0775, true)) {
  http_response_code(500);
  echo json_encode(['success'=>false,'message'=>'Failed to create upload directory']);
  exit;
}

$originalName = $_FILES['file']['name'] ?? 'file';
$ext  = pathinfo($originalName, PATHINFO_EXTENSION);
$base = 'lead_' . date('Ymd_His') . '_' . bin2hex(random_bytes(4));
$fileName = $ext ? ($base . '.' . $ext) : $base;

$destFs = $uploadDir . '/' . $fileName;
$destDb = $relativeFolder . '/' . $fileName;

if (!move_uploaded_file($_FILES['file']['tmp_name'], $destFs)) {
  http_response_code(500);
  echo json_encode(['success'=>false,'message'=>'Failed to store the uploaded file']);
  exit;
}

/* UPDATED INSERT: include price and offer_type */
$sql = "INSERT INTO offers_min
          (title, attachment_path, customer_id, notes, created_by, price, offer_type)
        VALUES (?, ?, ?, ?, ?, ?, ?)";

$stmt = $conn->prepare($sql);
if (!$stmt) {
  @unlink($destFs);
  http_response_code(500);
  echo json_encode(['success'=>false,'message'=>'DB prepare failed: '.$conn->error]);
  exit;
}

/* types: s s i s i d s  (NULLs allowed) */
$stmt->bind_param(
  "ssisdss",
  $title,
  $destDb,
  $customer_id,
  $notes,
  $created_by,
  $price,        // can be NULL; mysqli sends it as NULL fine
  $offer_type
);

if (!$stmt->execute()) {
  @unlink($destFs);
  http_response_code(500);
  echo json_encode(['success'=>false,'message'=>'DB insert failed: '.$stmt->error]);
  $stmt->close();
  exit;
}

$newId = $stmt->insert_id;
$stmt->close();

echo json_encode([
  'success' => true,
  'id' => $newId,
  'title' => $title,
  'attachment_path' => $destDb,
  'created_by' => $created_by,
  'price' => $price,
  'offer_type' => $offer_type
]);
