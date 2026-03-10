<?php
require_once '../../cors.php';
require_once '../../db_connection.php';

header("Content-Type: application/json");

// Get query parameters
$projectId = $_GET['project_id'] ?? null;
$scope     = $_GET['scope'] ?? 'user';
$scopeId   = $_GET['scope_id'] ?? null;
$teamId    = $_GET['team_id'] ?? null;
$from      = $_GET['from'] ?? null;
$to        = $_GET['to'] ?? null;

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
// STEP 4: Build query based on scope, date range, and project
// ============================================================================

$join = "";
$where = $isAllTime ? "WHERE 1=1 " : "WHERE DATE(o.order_date) BETWEEN ? AND ? ";
$params = $isAllTime ? [] : [$from, $to];
$types = $isAllTime ? "" : "ss";

// Add project filter if specified
if ($projectId !== null && $projectId !== '') {
  $where .= "AND o.project_id = ? ";
  $params[] = (int)$projectId;
  $types .= "i";
}

// Add scope filtering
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
// STEP 5: Execute main aggregation query
// ============================================================================

$sql = "
  SELECT
    COUNT(*) AS total_orders,

    SUM(CASE WHEN o.status = 'Pending' THEN 1 ELSE 0 END) AS pending,
    SUM(CASE WHEN o.status = 'Completed' THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN o.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled,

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

$itemStatusSql = "
  SELECT 
    COUNT(*) AS total_items,
    SUM(CASE WHEN oi.status = 'REQUESTED' THEN 1 ELSE 0 END) AS requested,
    SUM(CASE WHEN oi.status = 'READY' THEN 1 ELSE 0 END) AS ready,
    SUM(CASE WHEN oi.status = 'PARTIAL' THEN 1 ELSE 0 END) AS partial,
    SUM(CASE WHEN oi.status = 'ISSUED' THEN 1 ELSE 0 END) AS issued,
    SUM(CASE WHEN oi.status = 'RETURNED' THEN 1 ELSE 0 END) AS returned,
    SUM(CASE WHEN oi.status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelled
  FROM inv_order_items oi
  INNER JOIN inv_orders o ON oi.order_id = o.id
  $join
  $where
";

$itemStmt = $conn->prepare($itemStatusSql);
if (!empty($params)) {
  $itemStmt->bind_param($types, ...$params);
}
$itemStmt->execute();
$itemStatusResult = $itemStmt->get_result()->fetch_assoc();
$itemStmt->close();

// Calculate completion rate
$completionRate = 0;
if ($result["total_orders"] > 0) {
  $completionRate = round(($result["completed"] / $result["total_orders"]) * 100, 1);
}

// Calculate completion rate
$completionRate = 0;
if ($result["total_orders"] > 0) {
  $completionRate = round(($result["completed"] / $result["total_orders"]) * 100, 1);
}

// 🔹 NEW: Order Velocity - Daily order counts for last 30 days
$velocitySql = "
  SELECT 
    DATE(o.order_date) AS date,
    COUNT(*) AS order_count
  FROM inv_orders o
  $join
  $where
  GROUP BY DATE(o.order_date)
  ORDER BY date ASC
";

$velocityStmt = $conn->prepare($velocitySql);
if (!empty($params)) {
  $velocityStmt->bind_param($types, ...$params);
}
$velocityStmt->execute();
$velocityResult = $velocityStmt->get_result();

$dailyOrders = [];
while ($row = $velocityResult->fetch_assoc()) {
  $dailyOrders[] = [
    "date" => $row["date"],
    "count" => (int)$row["order_count"]
  ];
}
$velocityStmt->close();

// Calculate velocity metrics
$totalOrdersLast30Days = array_sum(array_column($dailyOrders, 'count'));
$dayCount = count($dailyOrders);

$avgOrdersPerDay = $dayCount > 0
  ? round($totalOrdersLast30Days / $dayCount, 1)
  : 0;
$peakDay = !empty($dailyOrders) ? array_reduce($dailyOrders, function($carry, $item) {
  return ($item['count'] > ($carry['count'] ?? 0)) ? $item : $carry;
}, []) : null;

// Calculate trend (comparing first 15 days vs last 15 days)
$firstHalf = array_slice($dailyOrders, 0, 15);
$secondHalf = array_slice($dailyOrders, 15, 15);
$firstHalfAvg = !empty($firstHalf) ? array_sum(array_column($firstHalf, 'count')) / count($firstHalf) : 0;
$secondHalfAvg = !empty($secondHalf) ? array_sum(array_column($secondHalf, 'count')) / count($secondHalf) : 0;
$trendPercentage = $firstHalfAvg > 0 ? round((($secondHalfAvg - $firstHalfAvg) / $firstHalfAvg) * 100, 1) : 0;
// ============================================================================
// USER PERFORMANCE (Orders per user)
// ============================================================================

$userPerformanceSql = "
  SELECT
    u.id AS user_id,
    u.username,

    COUNT(*) AS total_orders,
    SUM(CASE WHEN o.status = 'Completed' THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN o.status = 'Pending' THEN 1 ELSE 0 END) AS pending,
    SUM(CASE WHEN o.status = 'Cancelled' THEN 1 ELSE 0 END) AS cancelled

  FROM inv_orders o
  INNER JOIN Users u ON u.id = o.user_id
  $join
  $where
  GROUP BY u.id, u.username
  ORDER BY total_orders DESC
  LIMIT 10
";

$userStmt = $conn->prepare($userPerformanceSql);
if (!empty($params)) {
  $userStmt->bind_param($types, ...$params);
}
$userStmt->execute();
$userResult = $userStmt->get_result();

$userPerformance = [];
while ($row = $userResult->fetch_assoc()) {
  $completionRate = $row['total_orders'] > 0
    ? round(($row['completed'] / $row['total_orders']) * 100, 1)
    : 0;

  $userPerformance[] = [
    "user_id" => (int)$row["user_id"],
    "username" => $row["username"],
    "total" => (int)$row["total_orders"],
    "completed" => (int)$row["completed"],
    "pending" => (int)$row["pending"],
    "cancelled" => (int)$row["cancelled"],
    "completion_rate" => $completionRate
  ];
}
$userStmt->close();

// ============================================================================
// ITEMS PER ORDER (Order Complexity)
// ============================================================================

$itemsPerOrderSql = "
  SELECT
    AVG(items_count) AS avg_items_per_order,
    MIN(items_count) AS min_items_per_order,
    MAX(items_count) AS max_items_per_order
  FROM (
    SELECT
      o.id AS order_id,
      COUNT(oi.id) AS items_count
    FROM inv_orders o
    LEFT JOIN inv_order_items oi ON oi.order_id = o.id
    $join
    $where
    GROUP BY o.id
  ) x
";

$itemsStmt = $conn->prepare($itemsPerOrderSql);
if (!empty($params)) {
  $itemsStmt->bind_param($types, ...$params);
}
$itemsStmt->execute();
$itemsPerOrder = $itemsStmt->get_result()->fetch_assoc();
$itemsStmt->close();

// ============================================================================
// STEP 6: Return results
// ============================================================================

echo json_encode([
  "success" => true,
  "data" => [
    /* ---------------------------------
       Context & Filters
    --------------------------------- */
    "scope" => $scope,
    "scope_id" => $scope === 'all' ? null : (int)$scopeId,
    "project_id" => $projectId ? (int)$projectId : null,
    "from" => $from,
    "to" => $to,
    "is_all_time" => $isAllTime,

    /* ---------------------------------
       Orders Overview
    --------------------------------- */
    "total"     => (int)($result["total_orders"] ?? 0),
    "pending"   => (int)($result["pending"] ?? 0),
    "completed" => (int)($result["completed"] ?? 0),
    "cancelled" => (int)($result["cancelled"] ?? 0),
    "completion_rate" => $completionRate,

    /* ---------------------------------
       Pending Aging
    --------------------------------- */
    "pending_aging" => [
      "average_days" => round((float)($result["avg_pending_days"] ?? 0), 1),
      "max_days"     => (int)($result["max_pending_days"] ?? 0),
      "over_7_days"  => (int)($result["pending_7_days"] ?? 0),
      "over_14_days" => (int)($result["pending_14_days"] ?? 0),
      "over_30_days" => (int)($result["pending_30_days"] ?? 0),
    ],

    /* ---------------------------------
       Item Fulfillment Status
    --------------------------------- */
    "item_status" => [
      "total"     => (int)($itemStatusResult["total_items"] ?? 0),
      "requested" => (int)($itemStatusResult["requested"] ?? 0),
      "ready"     => (int)($itemStatusResult["ready"] ?? 0),
      "partial"   => (int)($itemStatusResult["partial"] ?? 0),
      "issued"    => (int)($itemStatusResult["issued"] ?? 0),
      "returned"  => (int)($itemStatusResult["returned"] ?? 0),
      "cancelled" => (int)($itemStatusResult["cancelled"] ?? 0),
    ],
    
    /* ---------------------------------
    Items per Order (Order Complexity)
    --------------------------------- */
    "items_per_order" => [
    "average" => round((float)($itemsPerOrder["avg_items_per_order"] ?? 0), 2),
    "min"     => (int)($itemsPerOrder["min_items_per_order"] ?? 0),
    "max"     => (int)($itemsPerOrder["max_items_per_order"] ?? 0),
    ],

    /* ---------------------------------
       Order Velocity (Filter-Aware)
    --------------------------------- */
    "velocity" => [
      "daily_orders"     => $dailyOrders,
      "avg_per_day"      => $avgOrdersPerDay,
      "peak_day"         => $peakDay,
      "trend_percentage" => $trendPercentage,
      "total_in_range"   => $totalOrdersLast30Days,
    ],

    /* ---------------------------------
       User Performance (Leaderboard)
    --------------------------------- */
    "user_performance" => $userPerformance,
  ],
]);
