<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function json_ok($data = []) {
  echo json_encode(["success" => true] + $data);
  exit;
}
function json_error($msg, $code = 400) {
  http_response_code($code);
  echo json_encode(["success" => false, "error" => $msg]);
  exit;
}

/* ----------------------------------------
   INPUT (optional filtering)
----------------------------------------- */
$project_id = (int)($_GET['project_id'] ?? 0);

/* ----------------------------------------
   QUERY - Get pending return requests
----------------------------------------- */
$sql = "
  SELECT
    r.id,
    r.project_id,
    pr.name AS project_name,

    r.order_item_id,
    r.product_id,
    p.name AS product_name,
    p.brand,

    r.requested_qty,
    r.status,
    r.note,

    r.requested_by,
    u.username AS requested_by_name,

    r.created_at,
    
    -- Get order info
    o.id AS order_id,
    o.order_date

  FROM project_return_requests r
  INNER JOIN Products p ON p.id = r.product_id
  INNER JOIN NewProjects pr ON pr.id = r.project_id
  INNER JOIN Users u ON u.id = r.requested_by
  LEFT JOIN inv_order_items oi ON oi.id = r.order_item_id
  LEFT JOIN inv_orders o ON o.id = oi.order_id

  WHERE r.status = 'PENDING'
";

$params = [];
$types  = "";

if ($project_id > 0) {
  $sql .= " AND r.project_id = ? ";
  $types .= "i";
  $params[] = $project_id;
}

$sql .= " ORDER BY r.created_at ASC ";

$stmt = $conn->prepare($sql);

if (!empty($params)) {
  $stmt->bind_param($types, ...$params);
}

$stmt->execute();
$rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
$stmt->close();

/* ----------------------------------------
   ✅ FETCH CABLE ALLOCATIONS PER REQUEST
----------------------------------------- */
foreach ($rows as &$r) {
  $r['is_cable'] = (($r['brand'] ?? '') === 'CableCuts');
  
  if ($r['is_cable']) {
    // Get stored cable return data from project_return_request_cables
    $stCable = $conn->prepare("
      SELECT
        prc.id,
        prc.allocation_id,
        prc.cable_piece_id,
        prc.returned_m,
        
        -- Get allocation details
        a.issued_m,
        a.returned_m AS allocation_returned_m,
        
        -- Get piece details
        cp.length_m AS piece_length,
        cp.status AS piece_status
        
      FROM project_return_request_cables prc
      INNER JOIN OrderItemCableAllocations a ON a.id = prc.allocation_id
      LEFT JOIN CablePieces cp ON cp.id = prc.cable_piece_id
      
      WHERE prc.request_id = ?
      ORDER BY prc.id ASC
    ");
    $stCable->bind_param("i", $r['id']);
    $stCable->execute();
    $cables = $stCable->get_result()->fetch_all(MYSQLI_ASSOC);
    $stCable->close();
    
    $r['cable_allocations'] = array_map(function($c) {
      return [
        'id' => (int)$c['id'],
        'allocation_id' => (int)$c['allocation_id'],
        'cable_piece_id' => (int)$c['cable_piece_id'],
        'returned_m' => (float)$c['returned_m'],
        
        // Context from allocation
        'issued_m' => (float)$c['issued_m'],
        'allocation_returned_m' => (float)$c['allocation_returned_m'],
        'max_returnable_m' => (float)$c['issued_m'] - (float)$c['allocation_returned_m'],
        
        // Piece info
        'piece_length' => (float)($c['piece_length'] ?? 0),
        'piece_status' => $c['piece_status'] ?? 'UNKNOWN'
      ];
    }, $cables);
  } else {
    $r['cable_allocations'] = null;
  }
}
unset($r);

/* ----------------------------------------
   RESPONSE
----------------------------------------- */
json_ok([
  "count" => count($rows),
  "requests" => array_map(function ($r) {
    return [
      "id" => (int)$r["id"],
      "project_id" => (int)$r["project_id"],
      "project_name" => $r["project_name"],
      
      "order_item_id" => (int)($r["order_item_id"] ?? 0),
      "order_id" => (int)($r["order_id"] ?? 0),
      "order_date" => $r["order_date"] ?? null,
      
      "product_id" => (int)$r["product_id"],
      "product_name" => $r["product_name"],

      "requested_qty" => (float)$r["requested_qty"],
      "status" => $r["status"],
      "note" => $r["note"],

      "requested_by" => (int)$r["requested_by"],
      "requested_by_name" => $r["requested_by_name"],

      "created_at" => $r["created_at"],
      
      // Cable data
      "is_cable" => $r["is_cable"],
      "cable_allocations" => $r["cable_allocations"]
    ];
  }, $rows)
]);