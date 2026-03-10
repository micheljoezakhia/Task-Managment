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

// Default date range = today
if (!$from || !$to) {
  $today = date('Y-m-d');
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
// STEP 4: Lookup username for user scope
// ============================================================================

$username = null;

// We need username whenever we are filtering by a specific user
$needsUsername = ($scope === 'user') || ($scope === 'team' && $scopeId != $teamId);

if ($needsUsername) {
  $userStmt = $conn->prepare("SELECT username FROM Users WHERE id = ?");
  $userStmt->bind_param("i", $scopeId);
  $userStmt->execute();
  $userResult = $userStmt->get_result();

  if ($userRow = $userResult->fetch_assoc()) {
    $username = $userRow['username'];
  } else {
    http_response_code(404);
    echo json_encode(["success" => false, "error" => "User not found"]);
    exit;
  }

  $userStmt->close();
}


// ============================================================================
// STEP 5: Build query based on scope
// ============================================================================

// Base WHERE (date overlap)
// Booking overlaps range if: start_date <= to AND end_date >= from
$where  = "WHERE oc.start_date <= ? AND oc.end_date >= ? ";
$params = [$to, $from];
$types  = "ss";

$join = "";

if ($scope === 'all') {
  // no extra filters

} elseif ($scope === 'user') {
  // filter by username
  $where .= "AND oc.username = ? ";
  $params[] = $username;
  $types   .= "s";

} else {
  // scope === 'team'
  $join  = "INNER JOIN Tasks t ON t.id = oc.task_id ";
  $join .= "INNER JOIN TaskTemplates tt ON t.template_id = tt.id ";

  // ✅ team filter uses team_id (NOT scope_id)
  $where .= "AND tt.team_id = ? ";
  $params[] = (int)$teamId;
  $types   .= "i";

  // ✅ optional: user inside team
  if ($scopeId != $teamId) {
    $where .= "AND oc.username = ? ";
    $params[] = $username;
    $types   .= "s";
  }
}

// ============================================================================
// STEP 6: Execute query
// ============================================================================

// Aggregated query
$sql = "
  SELECT
    COUNT(*) AS total_bookings,

    SUM(
      CASE
        WHEN oc.start_date <= CURDATE()
         AND oc.end_date >= CURDATE()
        THEN 1 ELSE 0
      END
    ) AS active_bookings,

    SUM(
      CASE
        WHEN oc.start_date > CURDATE()
        THEN 1 ELSE 0
      END
    ) AS upcoming_bookings,

    SUM(
      CASE
        WHEN oc.end_date < CURDATE()
        THEN 1 ELSE 0
      END
    ) AS completed_bookings

  FROM order_car oc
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
// STEP 7: Return results
// ============================================================================

echo json_encode([
  "success" => true,
  "data" => [
    "scope" => $scope,
    "scope_id" => $scope === 'all' ? null : $scopeId,
    "from" => $from,
    "to" => $to,

    "total_bookings"     => (int)($row["total_bookings"] ?? 0),
    "active_bookings"    => (int)($row["active_bookings"] ?? 0),
    "upcoming_bookings"  => (int)($row["upcoming_bookings"] ?? 0),
    "completed_bookings" => (int)($row["completed_bookings"] ?? 0),
  ],
]);