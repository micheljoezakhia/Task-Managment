<?php
require_once '../cors.php';
require_once '../db_connection.php';

header("Content-Type: application/json");

/*
  Query params:
  - scope: user | team | all  (NEW: added 'all' for admins)
  - scope_id: int (user_id or team_id) - not required for scope=all
  - user_mode: assigned | created   (only for scope=user)
  - date_field: created_at | start_date | due_date
  - from: YYYY-MM-DD
  - to:   YYYY-MM-DD
*/

// ============================================================================
// STEP 1: Extract headers and parameters
// ============================================================================


// Get query parameters
$scope     = $_GET['scope'] ?? 'user';
$scopeId   = $_GET['scope_id'] ?? null;
$teamId    = $_GET['team_id'] ?? null;   
$userMode  = $_GET['user_mode'] ?? 'assigned';
$dateField = $_GET['date_field'] ?? 'created_at';
$from      = $_GET['from'] ?? null;
$to        = $_GET['to'] ?? null;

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

// Validate user_mode
if (!in_array($userMode, ['assigned', 'created'], true)) {
  http_response_code(400);
  echo json_encode(["success" => false, "error" => "Invalid user_mode. Must be 'assigned' or 'created'"]);
  exit;
}

// Validate date_field
if (!in_array($dateField, ['created_at', 'start_date', 'due_date'], true)) {
  http_response_code(400);
  echo json_encode(["success" => false, "error" => "Invalid date_field. Must be 'created_at', 'start_date', or 'due_date'"]);
  exit;
}

// ============================================================================
// STEP 4: Build query based on scope
// ============================================================================

$join = "";
$where = "WHERE 1=1 ";
$params = [];
$types = "";

if ($scope === 'all') {
  // Admin: no filtering

}
elseif ($scope === 'team') {

  // Team filter via template
  $join .= " LEFT JOIN TaskTemplates tt ON t.template_id = tt.id ";
  $where .= " AND tt.team_id = ? ";
  $params[] = (int)$teamId;
  $types .= "i";

  // Optional: user inside team
  if ($scopeId != $teamId) {
    if ($userMode === 'assigned') {
      $where .= " AND t.assigned_to_user_id = ? ";
    } else {
      $where .= " AND t.created_by_user_id = ? ";
    }
    $params[] = (int)$scopeId;
    $types .= "i";
  }

}
elseif ($scope === 'user') {

  if ($userMode === 'assigned') {
    $where .= " AND t.assigned_to_user_id = ? ";
  } else {
    $where .= " AND t.created_by_user_id = ? ";
  }
  $params[] = (int)$scopeId;
  $types .= "i";
}

// Date filter (only if NOT all-time)
// created_at is timestamp, others are DATE
if (!$isAllTime) {
  $where .= " AND DATE(t.$dateField) BETWEEN ? AND ? ";
  $params[] = $from;
  $params[] = $to;
  $types .= "ss";
}


// ============================================================================
// STEP 5: Execute query
// ============================================================================

// Query (counts by status + total)
$sql = "
  SELECT
    COUNT(*) AS total_tasks,
    SUM(CASE WHEN t.status = 'Not Started' THEN 1 ELSE 0 END) AS not_started,
    SUM(CASE WHEN t.status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress,
    SUM(CASE WHEN t.status = 'Completed' THEN 1 ELSE 0 END) AS completed
  FROM Tasks t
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
    "user_mode" => $userMode,
    "date_field" => $dateField,
    "from" => $from,
    "to" => $to,
    "is_all_time" => $isAllTime,

    "total_tasks" => (int)($row["total_tasks"] ?? 0),
    "not_started" => (int)($row["not_started"] ?? 0),
    "in_progress" => (int)($row["in_progress"] ?? 0),
    "completed" => (int)($row["completed"] ?? 0),
  ],
]);