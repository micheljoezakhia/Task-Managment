<?php
require_once '../../cors.php';
require_once '../../db_connection.php';

header("Content-Type: application/json");

// Get query parameters
$scope   = $_GET['scope'] ?? 'user';
$scopeId = $_GET['scope_id'] ?? null;
$teamId  = $_GET['team_id'] ?? null;
$from    = $_GET['from'] ?? null;
$to      = $_GET['to'] ?? null;

// Check if requesting all-time statistics
$isAllTime = empty($from) && empty($to);

// Validate dates only if not requesting all-time
if (!$isAllTime && (!$from || !$to)) {
  http_response_code(400);
  echo json_encode([
    "success" => false,
    "error" => "Both 'from' and 'to' dates are required, or leave both empty for all-time statistics"
  ]);
  exit;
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
// STEP 4: Build query based on scope and date range
// ============================================================================

$join = "";
$where = $isAllTime ? "WHERE 1=1 " : "WHERE DATE(o.order_date) BETWEEN ? AND ? ";
$params = $isAllTime ? [] : [$from, $to];
$types = $isAllTime ? "" : "ss";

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

$sql = "
  SELECT
    COUNT(*) AS total_orders,

    SUM(CASE WHEN o.status = 'Pending' THEN 1 ELSE 0 END) AS pending,
    SUM(CASE WHEN o.status = 'Completed' THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN o.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,

    /* ----------------------------
       Orders by type
    ---------------------------- */
    SUM(CASE WHEN o.order_type = 'PROJECT' THEN 1 ELSE 0 END) AS project_orders,
    SUM(CASE WHEN o.order_type = 'DISTRIBUTION' THEN 1 ELSE 0 END) AS distribution_orders,
    SUM(CASE WHEN o.order_type = 'AFTER_SALES' THEN 1 ELSE 0 END) AS aftersales_orders,

    /* ----------------------------
       Pending aging analytics
    ---------------------------- */
    AVG(
      CASE
        WHEN o.status = 'Pending'
        THEN DATEDIFF(CURDATE(), DATE(o.order_date))
        ELSE NULL
      END
    ) AS avg_pending_days,

    MAX(
      CASE
        WHEN o.status = 'Pending'
        THEN DATEDIFF(CURDATE(), DATE(o.order_date))
        ELSE NULL
      END
    ) AS max_pending_days,

    SUM(
      CASE
        WHEN o.status = 'Pending'
         AND DATEDIFF(CURDATE(), DATE(o.order_date)) >= 7
        THEN 1 ELSE 0
      END
    ) AS pending_7_days,

    SUM(
      CASE
        WHEN o.status = 'Pending'
         AND DATEDIFF(CURDATE(), DATE(o.order_date)) >= 14
        THEN 1 ELSE 0
      END
    ) AS pending_14_days,

    SUM(
      CASE
        WHEN o.status = 'Pending'
         AND DATEDIFF(CURDATE(), DATE(o.order_date)) >= 30
        THEN 1 ELSE 0
      END
    ) AS pending_30_days

  FROM inv_orders o
  $join
  $where
";

$stmt = $conn->prepare($sql);
if (!empty($params)) {
  $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result()->fetch_assoc();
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

    "total"     => (int)($result["total_orders"] ?? 0),
    "pending"   => (int)($result["pending"] ?? 0),
    "completed" => (int)($result["completed"] ?? 0),
    "cancelled" => (int)($result["cancelled"] ?? 0),

    "by_type" => [
      "project"       => (int)($result["project_orders"] ?? 0),
      "distribution"  => (int)($result["distribution_orders"] ?? 0),
      "after_sales"   => (int)($result["aftersales_orders"] ?? 0),
    ],
    
    "pending_aging" => [
      "average_days" => round((float)($result["avg_pending_days"] ?? 0), 1),
      "max_days"     => (int)($result["max_pending_days"] ?? 0),
      "over_7_days"  => (int)($result["pending_7_days"] ?? 0),
      "over_14_days" => (int)($result["pending_14_days"] ?? 0),
      "over_30_days" => (int)($result["pending_30_days"] ?? 0),
    ],
  ],
]);