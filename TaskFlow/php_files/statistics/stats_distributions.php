<?php
require_once '../cors.php';
require_once '../db_connection.php';

header("Content-Type: application/json");

/*
  Query params:
  - scope: user | team | all  (NEW: added 'all' for admins)
  - scope_id: user_id | team_id - not required for scope=all
  - from: YYYY-MM-DD
  - to:   YYYY-MM-DD
*/


// Get query parameters
$scope   = $_GET['scope'] ?? 'user';
$scopeId = $_GET['scope_id'] ?? null;
$teamId  = $_GET['team_id'] ?? null;   // ✅ ADD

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

$where  = "WHERE 1=1 ";
$params = [];
$types  = "";

$join = "";

// Apply date filter ONLY if not all-time
if (!$isAllTime) {
  $where .= "AND DATE(d.order_date) BETWEEN ? AND ? ";
  $params[] = $from;
  $params[] = $to;
  $types .= "ss";
}


if ($scope === 'all') {
  // Admin: no filtering

}
elseif ($scope === 'user') {

  $where .= "AND d.created_by_user_id = ? ";
  $params[] = (int)$scopeId;
  $types .= "i";

}
elseif ($scope === 'team') {

  // Always filter by team
  $join = "INNER JOIN UserTeams ut ON ut.user_id = d.created_by_user_id";
  $where .= "AND ut.team_id = ? ";
  $params[] = (int)$teamId;
  $types .= "i";

  // Optional: specific user inside team
  if ($scopeId != $teamId) {
    $where .= "AND d.created_by_user_id = ? ";
    $params[] = (int)$scopeId;
    $types .= "i";
  }
}

// ============================================================================
// STEP 5: Execute query
// ============================================================================

/* Single aggregated query */
$sql = "
  SELECT
    COUNT(*) AS total,

    SUM(CASE WHEN d.status = 'pending' THEN 1 ELSE 0 END) AS pending,
    SUM(CASE WHEN d.status = 'completed' THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN d.status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
    SUM(CASE WHEN d.status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled

  FROM Distributions d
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

    "total" => (int)($row["total"] ?? 0),
    "by_status" => [
      "pending" => (int)($row["pending"] ?? 0),
      "completed" => (int)($row["completed"] ?? 0),
      "delivered" => (int)($row["delivered"] ?? 0),
      "cancelled" => (int)($row["cancelled"] ?? 0),
    ]
  ],
]);