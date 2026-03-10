<?php
require_once '../cors.php';
require_once '../db_connection.php';

header("Content-Type: application/json");

/*
  Query params:
  - scope: user | team | all  (NEW: added 'all' for admins)
  - scope_id: user_id | team_id - not required for scope=all
  - from: YYYY-MM-DD
  - to: YYYY-MM-DD
*/

// Get query parameters
$scope   = $_GET['scope'] ?? 'user';
$scopeId = $_GET['scope_id'] ?? null;
$teamId  = $_GET['team_id'] ?? null; 
$from    = $_GET['from'] ?? null;
$to      = $_GET['to'] ?? null;

// ============================================================================
// STEP 1.5: Normalize dates & detect All Time
// ============================================================================

// Normalize "null" strings coming from frontend
if ($from === 'null') $from = null;
if ($to === 'null')   $to   = null;

// All Time = no from AND no to
$isAllTime = (!$from && !$to);

$today = date('Y-m-d');

if ($isAllTime) {
  // 👇 Your real system start date
  $from = '2021-01-01';
  $to   = $today;
} else {
  // Normal behavior
  $from = $from ?: $today;
  $to   = $to   ?: $today;
}



// ============================================================================
// STEP 2: Validate inputs
// ============================================================================

// Validate scope
if (!in_array($scope, ['user', 'team', 'all'], true)) {
  http_response_code(400);
  echo json_encode(["success" => false, "error" => "Invalid scope. Must be 'user', 'team', or 'all'"]);
  exit;
}


// ============================================================================
// STEP 4: Build query based on scope
// ============================================================================

$join = "";
$where = "WHERE 1=1 ";
$params = [];
$types = "";

// Apply date filter ONLY if not all-time
if (!$isAllTime) {
  $where .= "AND DATE(o.order_date) BETWEEN ? AND ? ";
  $params[] = $from;
  $params[] = $to;
  $types .= "ss";
}

if ($scope === 'all') {
  // Admin: no user/team filtering

}
elseif ($scope === 'user') {

  $where .= "AND o.user_id = ? ";
  $params[] = (int)$scopeId;
  $types .= "i";

}
elseif ($scope === 'team') {

  // Always filter by team
  $join = "INNER JOIN UserTeams ut ON ut.user_id = o.user_id";
  $where .= "AND ut.team_id = ? ";
  $params[] = (int)$teamId;
  $types .= "i";

  // Optional: specific user inside the team
  if ($scopeId != $teamId) {
    $where .= "AND o.user_id = ? ";
    $params[] = (int)$scopeId;
    $types .= "i";
  }
}

// ============================================================================
// STEP 5: Execute query
// ============================================================================

// Single aggregated query
$sql = "
  SELECT
    COUNT(*) AS total_orders,
    SUM(CASE WHEN o.status = 'Pending' THEN 1 ELSE 0 END) AS orders_pending,
    SUM(CASE WHEN o.status = 'Completed' THEN 1 ELSE 0 END) AS orders_completed,
    SUM(CASE WHEN o.status = 'Cancelled' THEN 1 ELSE 0 END) AS orders_cancelled
  FROM inv_orders o
  $join
  $where
";

$stmt = $conn->prepare($sql);
if (!empty($params)) {
  $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$row = $stmt->get_result()->fetch_assoc();
$stmt->close();

// ============================================================================
// STEP 6: Return results
// ============================================================================
echo json_encode([
  "success" => true,
  "data" => [
    "scope" => $scope,
    "scope_id" => $scope === 'all' ? null : (int)$scopeId,
    "from" => $from,
    "to" => $to,
    "is_all_time" => $isAllTime,
    "total_orders" => (int)$row["total_orders"],
    "orders_pending" => (int)$row["orders_pending"],
    "orders_completed" => (int)$row["orders_completed"],
    "orders_cancelled" => (int)$row["orders_cancelled"],
  ]
]);
