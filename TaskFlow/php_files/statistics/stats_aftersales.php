<?php
require_once '../cors.php';
require_once '../db_connection.php';

header("Content-Type: application/json");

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
// STEP 3: Build query based on scope
// ============================================================================

$where  = "WHERE 1=1 ";
$params = [];
$types  = "";

// Apply date filter ONLY if not all-time
if (!$isAllTime) {
  $where .= "AND DATE(a.created_at) BETWEEN ? AND ? ";
  $params[] = $from;
  $params[] = $to;
  $types   .= "ss";
}

if ($scope === 'all') {
  // Admin: no filtering

}
elseif ($scope === 'user') {

  // User must have at least one task in the case
  $where .= "
    AND EXISTS (
      SELECT 1
      FROM AfterSalesTasks ast
      JOIN Tasks t ON t.id = ast.task_id
      WHERE ast.aftersales_id = a.id
        AND t.assigned_to_user_id = ?
    )
  ";
  $params[] = (int)$scopeId;
  $types   .= "i";

}
elseif ($scope === 'team') {

  // Team-based cases via task templates
  $where .= "
    AND EXISTS (
      SELECT 1
      FROM AfterSalesTasks ast
      JOIN Tasks t ON t.id = ast.task_id
      JOIN TaskTemplates tt ON t.template_id = tt.id
      WHERE ast.aftersales_id = a.id
        AND tt.team_id = ?
  ";
  $params[] = (int)$teamId;
  $types   .= "i";

  // Optional: specific user inside team
  if ($scopeId != $teamId) {
    $where .= " AND t.assigned_to_user_id = ? ";
    $params[] = (int)$scopeId;
    $types   .= "i";
  }

  $where .= ")";
}

// ============================================================================
// STEP 5: Execute query
// ============================================================================

// Aggregated query (case-level)
$sql = "
  SELECT
    COUNT(*) AS total,

    SUM(CASE WHEN a.status = 'Pending' THEN 1 ELSE 0 END) AS pending,
    SUM(CASE WHEN a.status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress,
    SUM(CASE WHEN a.status = 'Completed' THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN a.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled

  FROM AfterSales a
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
      "Pending"     => (int)($row["pending"] ?? 0),
      "In Progress" => (int)($row["in_progress"] ?? 0),
      "Completed"   => (int)($row["completed"] ?? 0),
      "Cancelled"   => (int)($row["cancelled"] ?? 0),
    ]
  ],
]);