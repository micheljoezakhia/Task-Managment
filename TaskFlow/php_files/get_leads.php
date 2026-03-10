<?php
// get_leads.php
include_once 'cors.php';
include_once 'db_connection.php';

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

$include_locked = isset($_GET['include_locked']) && $_GET['include_locked'] == '1';

/* OPTIONAL filters */
$mine        = isset($_GET['mine']) && $_GET['mine'] == '1';
$created_byQ = isset($_GET['created_by']) && $_GET['created_by'] !== '' ? (int)$_GET['created_by'] : null;
$headerUser  = !empty($_SERVER['HTTP_X_USER_ID']) ? (int)$_SERVER['HTTP_X_USER_ID'] : null;

/* NEW optional filters */
$typeQ       = isset($_GET['type']) && $_GET['type'] !== '' ? trim($_GET['type']) : null;
$priceMinQ   = isset($_GET['price_min']) && $_GET['price_min'] !== '' ? (float)$_GET['price_min'] : null;
$priceMaxQ   = isset($_GET['price_max']) && $_GET['price_max'] !== '' ? (float)$_GET['price_max'] : null;

$sql = "SELECT
          o.id,
          o.title,
          o.attachment_path,
          o.customer_id,
          c.name AS customer_name,
          o.notes,
          o.created_at,
          o.converted_project_id,
          o.is_locked,
          o.created_by,
          u.username AS created_by_name,
          o.price,                          -- NEW
          o.offer_type                      -- NEW
        FROM offers_min o
        LEFT JOIN Customers c ON c.id = o.customer_id
        LEFT JOIN Users u ON u.id = o.created_by";

$conds = [];
$params = [];
$types  = "";

/* unlocked by default */
if (!$include_locked) $conds[] = "o.is_locked = 0";

/* mine / created_by filter */
if ($mine && $headerUser) {
  $conds[] = "o.created_by = ?";
  $types  .= "i";
  $params[] = $headerUser;
} elseif ($created_byQ !== null) {
  $conds[] = "o.created_by = ?";
  $types  .= "i";
  $params[] = $created_byQ;
}

/* NEW: type filter */
if ($typeQ !== null) {
  $conds[] = "o.offer_type = ?";
  $types  .= "s";
  $params[] = $typeQ;
}

/* NEW: price range filters */
if ($priceMinQ !== null) {
  $conds[] = "o.price >= ?";
  $types  .= "d";
  $params[] = $priceMinQ;
}
if ($priceMaxQ !== null) {
  $conds[] = "o.price <= ?";
  $types  .= "d";
  $params[] = $priceMaxQ;
}

if (!empty($conds)) {
  $sql .= " WHERE " . implode(" AND ", $conds);
}

$sql .= " ORDER BY o.created_at DESC";

/* If we have params, use prepared; else run directly */
if (!empty($params)) {
  $stmt = $conn->prepare($sql);
  if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>'DB prepare failed: '.$conn->error]);
    exit;
  }
  $stmt->bind_param($types, ...$params);
  if (!$stmt->execute()) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>'DB exec failed: '.$stmt->error]);
    exit;
  }
  $res = $stmt->get_result();
} else {
  $res = $conn->query($sql);
  if (!$res) {
    http_response_code(500);
    echo json_encode(['success'=>false,'message'=>'DB query failed: '.$conn->error]);
    exit;
  }
}

$rows = [];
while ($row = $res->fetch_assoc()) {
  // Normalize numeric price to float (or null)
  if ($row['price'] !== null) $row['price'] = (float)$row['price'];
  $rows[] = $row;
}
if (isset($stmt)) $stmt->close();

echo json_encode(['success'=>true, 'offers'=>$rows]);
