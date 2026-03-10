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

// Validate scope
if (!in_array($scope, ['user', 'team', 'all'], true)) {
  http_response_code(400);
  echo json_encode(["success" => false, "error" => "Invalid scope. Must be 'user', 'team', or 'all'"]);
  exit;
}

// ============================================================================
// Build query filters based on scope and date range
// ============================================================================

$procurementJoin = "";
$procurementWhere = $isAllTime ? "WHERE 1=1 " : "WHERE DATE(p.created_at) BETWEEN ? AND ? ";
$params = $isAllTime ? [] : [$from, $to];
$types = $isAllTime ? "" : "ss";

if ($scope === 'all') {
  // No additional filters
}
elseif ($scope === 'user') {
  $procurementWhere .= "AND p.user_id = ? ";
  $params[] = (int)$scopeId;
  $types .= "i";
}
elseif ($scope === 'team') {
  $procurementJoin = "INNER JOIN UserTeams ut ON ut.user_id = p.user_id";
  $procurementWhere .= "AND ut.team_id = ? ";
  $params[] = (int)$teamId;
  $types .= "i";

  if ($scopeId != $teamId) {
    $procurementWhere .= "AND p.user_id = ? ";
    $params[] = (int)$scopeId;
    $types .= "i";
  }
}

// ============================================================================
// 1. PROCUREMENT OVERVIEW - Status Breakdown
// ============================================================================

$overviewSql = "
  SELECT
    COUNT(*) AS total_procurements,
    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending_count,
    SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered_count,
    SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled_count,
    AVG(CASE 
      WHEN status = 'delivered' AND delivered_date IS NOT NULL 
      THEN DATEDIFF(delivered_date, expected_date) 
      ELSE NULL 
    END) AS avg_delivery_delay_days
  FROM procurements p
  $procurementJoin
  $procurementWhere
";

$overviewStmt = $conn->prepare($overviewSql);
if (!empty($params)) {
  $overviewStmt->bind_param($types, ...$params);
}
$overviewStmt->execute();
$overviewResult = $overviewStmt->get_result()->fetch_assoc();
$overviewStmt->close();

// ============================================================================
// 2. PROCUREMENT ITEMS SUMMARY
// ============================================================================

$itemsSql = "
  SELECT
    SUM(pi.ordered_qty) AS total_ordered_qty,
    SUM(pi.received_qty) AS total_received_qty,
    COUNT(DISTINCT pi.product_id) AS unique_products_count,
    COUNT(*) AS total_line_items
  FROM procurement_items pi
  INNER JOIN procurements p ON p.id = pi.procurement_id
  $procurementJoin
  $procurementWhere
";

$itemsStmt = $conn->prepare($itemsSql);
if (!empty($params)) {
  $itemsStmt->bind_param($types, ...$params);
}
$itemsStmt->execute();
$itemsResult = $itemsStmt->get_result()->fetch_assoc();
$itemsStmt->close();

// ============================================================================
// 3. TOP SUPPLIERS by Procurement Count
// ============================================================================

$topSuppliersSql = "
  SELECT
    s.id,
    s.name,
    s.email,
    s.phone,
    COUNT(p.id) AS procurement_count,
    SUM(CASE WHEN p.status = 'delivered' THEN 1 ELSE 0 END) AS delivered_count,
    SUM(CASE WHEN p.status = 'pending' THEN 1 ELSE 0 END) AS pending_count
  FROM procurements p
  INNER JOIN Suppliers s ON s.id = p.supplier_id
  $procurementJoin
  $procurementWhere
  GROUP BY s.id, s.name, s.email, s.phone
  ORDER BY procurement_count DESC
  LIMIT 10
";

$topSuppliersStmt = $conn->prepare($topSuppliersSql);
if (!empty($params)) {
  $topSuppliersStmt->bind_param($types, ...$params);
}
$topSuppliersStmt->execute();
$topSuppliersResult = $topSuppliersStmt->get_result();

$topSuppliers = [];
while ($row = $topSuppliersResult->fetch_assoc()) {
  $topSuppliers[] = [
    "supplier_id" => (int)$row["id"],
    "name" => $row["name"],
    "email" => $row["email"],
    "phone" => $row["phone"],
    "procurement_count" => (int)$row["procurement_count"],
    "delivered_count" => (int)$row["delivered_count"],
    "pending_count" => (int)$row["pending_count"]
  ];
}
$topSuppliersStmt->close();

// ============================================================================
// 4. GET ALL BRANDS from Products table
// ============================================================================
$brandsSql = "SELECT DISTINCT brand FROM Products WHERE brand != '' AND brand IS NOT NULL ORDER BY brand ASC";
$brandsStmt = $conn->prepare($brandsSql);
$brandsStmt->execute();
$brandsResult = $brandsStmt->get_result();

$allBrands = [];
while ($row = $brandsResult->fetch_assoc()) {
  $allBrands[] = $row["brand"];
}
$brandsStmt->close();

// ============================================================================
// 5. TOP PROCURED PRODUCTS (no brand filter - client-side filtering)
// ============================================================================

$topProductsSql = "
  SELECT
    prod.id,
    prod.name,
    prod.brand,
    prod.category,
    SUM(pi.ordered_qty) AS total_ordered,
    SUM(pi.received_qty) AS total_received,
    COUNT(DISTINCT pi.procurement_id) AS procurement_count
  FROM procurement_items pi
  INNER JOIN Products prod ON prod.id = pi.product_id
  INNER JOIN procurements p ON p.id = pi.procurement_id
  $procurementJoin
  $procurementWhere
  GROUP BY prod.id, prod.name, prod.brand, prod.category
  ORDER BY total_ordered DESC
  LIMIT 100
";

$topProductsStmt = $conn->prepare($topProductsSql);
if (!empty($params)) {
  $topProductsStmt->bind_param($types, ...$params);
}
$topProductsStmt->execute();
$topProductsResult = $topProductsStmt->get_result();

$topProducts = [];
while ($row = $topProductsResult->fetch_assoc()) {
  $topProducts[] = [
    "product_id" => (int)$row["id"],
    "name" => $row["name"],
    "brand" => $row["brand"],
    "category" => $row["category"],
    "total_ordered" => (int)$row["total_ordered"],
    "total_received" => (int)$row["total_received"],
    "procurement_count" => (int)$row["procurement_count"]
  ];
}
$topProductsStmt->close();

// ============================================================================
// 6. PENDING PROCUREMENTS - Overdue
// ============================================================================

$overdueSql = "
  SELECT
    p.id,
    p.expected_date,
    s.name AS supplier_name,
    u.username,
    DATEDIFF(CURDATE(), p.expected_date) AS days_overdue,
    COUNT(pi.id) AS item_count
  FROM procurements p
  LEFT JOIN Suppliers s ON s.id = p.supplier_id
  LEFT JOIN Users u ON u.id = p.user_id
  LEFT JOIN procurement_items pi ON pi.procurement_id = p.id
  $procurementJoin
  $procurementWhere
  AND p.status = 'pending'
  AND p.expected_date < CURDATE()
  GROUP BY p.id, p.expected_date, s.name, u.username
  ORDER BY days_overdue DESC
  LIMIT 10
";

$overdueStmt = $conn->prepare($overdueSql);
if (!empty($params)) {
  $overdueStmt->bind_param($types, ...$params);
}
$overdueStmt->execute();
$overdueResult = $overdueStmt->get_result();

$overdueProcurements = [];
while ($row = $overdueResult->fetch_assoc()) {
  $overdueProcurements[] = [
    "procurement_id" => (int)$row["id"],
    "expected_date" => $row["expected_date"],
    "supplier_name" => $row["supplier_name"],
    "username" => $row["username"],
    "days_overdue" => (int)$row["days_overdue"],
    "item_count" => (int)$row["item_count"]
  ];
}
$overdueStmt->close();

// ============================================================================
// 7. PROCUREMENT vs DEMAND GAP ANALYSIS
// ============================================================================

// Build WHERE clause for inventory orders (demand side - same filters)
$demandJoin = "";
$demandWhere = $isAllTime ? "WHERE 1=1 " : "WHERE DATE(io.order_date) BETWEEN ? AND ? ";
$demandParams = $isAllTime ? [] : [$from, $to];
$demandTypes = $isAllTime ? "" : "ss";

if ($scope === 'all') {
}
elseif ($scope === 'user') {
  $demandWhere .= "AND io.user_id = ? ";
  $demandParams[] = (int)$scopeId;
  $demandTypes .= "i";
}
elseif ($scope === 'team') {
  $demandJoin = "INNER JOIN UserTeams ut2 ON ut2.user_id = io.user_id";
  $demandWhere .= "AND ut2.team_id = ? ";
  $demandParams[] = (int)$teamId;
  $demandTypes .= "i";

  if ($scopeId != $teamId) {
    $demandWhere .= "AND io.user_id = ? ";
    $demandParams[] = (int)$scopeId;
    $demandTypes .= "i";
  }
}

$gapAnalysisSql = "
  SELECT
    prod.id,
    prod.name,
    prod.brand,
    prod.category,

    /* Procurement data */
    COALESCE(SUM(pi.ordered_qty), 0) AS total_procured,
    COALESCE(AVG(pi.ordered_qty), 0) AS avg_procurement_qty,
    COUNT(DISTINCT pi.procurement_id) AS procurement_count,

    /* Demand data (already 1 row per product_id in derived table) */
    COALESCE(MAX(demand.total_requested), 0) AS total_requested,
    COALESCE(MAX(demand.avg_requested_qty), 0) AS avg_requested_qty,
    COALESCE(MAX(demand.request_count), 0) AS request_count

  FROM Products prod
  INNER JOIN procurement_items pi ON pi.product_id = prod.id
  INNER JOIN procurements p ON p.id = pi.procurement_id
  $procurementJoin

  LEFT JOIN (
    SELECT
      oi.product_id,
      SUM(oi.quantity) AS total_requested,
      AVG(oi.quantity) AS avg_requested_qty,
      COUNT(DISTINCT oi.order_id) AS request_count
    FROM inv_order_items oi
    INNER JOIN inv_orders io ON io.id = oi.order_id
    $demandJoin
    $demandWhere
    GROUP BY oi.product_id
  ) demand ON demand.product_id = prod.id

  $procurementWhere

  GROUP BY prod.id, prod.name, prod.brand, prod.category

  HAVING COALESCE(MAX(demand.total_requested), 0) > COALESCE(SUM(pi.ordered_qty), 0)

  ORDER BY (COALESCE(MAX(demand.total_requested), 0) - COALESCE(SUM(pi.ordered_qty), 0)) DESC
  LIMIT 20
";


$gapStmt = $conn->prepare($gapAnalysisSql);

// Combine procurement params and demand params for binding
$allGapParams = array_merge($params, $demandParams);
$allGapTypes = $types . $demandTypes;

if (!empty($allGapParams)) {
  $gapStmt->bind_param($allGapTypes, ...$allGapParams);
}
$gapStmt->execute();
$gapResult = $gapStmt->get_result();

$procurementGap = [];
while ($row = $gapResult->fetch_assoc()) {
  $totalProcured = (float)$row["total_procured"];
  $totalRequested = (float)$row["total_requested"];
  $gap = $totalRequested - $totalProcured;
  $gapPercentage = $totalRequested > 0 ? round(($gap / $totalRequested) * 100, 1) : 0;

  $procurementGap[] = [
    "product_id" => (int)$row["id"],
    "name" => $row["name"],
    "brand" => $row["brand"],
    "category" => $row["category"],
    "total_procured" => $totalProcured,
    "avg_procurement_qty" => round((float)$row["avg_procurement_qty"], 1),
    "procurement_count" => (int)$row["procurement_count"],
    "total_requested" => $totalRequested,
    "avg_requested_qty" => round((float)$row["avg_requested_qty"], 1),
    "request_count" => (int)$row["request_count"],
    "shortage_gap" => round($gap, 1),
    "gap_percentage" => $gapPercentage
  ];
}
$gapStmt->close();

// ============================================================================
// RETURN RESPONSE
// ============================================================================

echo json_encode([
  "success" => true,
  "data" => [
    "scope" => $scope,
    "scope_id" => $scope === 'all' ? null : (int)$scopeId,
    "from" => $from,
    "to" => $to,
    "is_all_time" => $isAllTime,

    "overview" => [
      "total_procurements" => (int)($overviewResult["total_procurements"] ?? 0),
      "pending_count" => (int)($overviewResult["pending_count"] ?? 0),
      "delivered_count" => (int)($overviewResult["delivered_count"] ?? 0),
      "cancelled_count" => (int)($overviewResult["cancelled_count"] ?? 0),
      "avg_delivery_delay_days" => $overviewResult["avg_delivery_delay_days"] 
        ? round((float)$overviewResult["avg_delivery_delay_days"], 1) 
        : 0
    ],

    "items_summary" => [
      "total_ordered_qty" => (int)($itemsResult["total_ordered_qty"] ?? 0),
      "total_received_qty" => (int)($itemsResult["total_received_qty"] ?? 0),
      "unique_products_count" => (int)($itemsResult["unique_products_count"] ?? 0),
      "total_line_items" => (int)($itemsResult["total_line_items"] ?? 0)
    ],

    "all_brands" => $allBrands,
    "top_suppliers" => $topSuppliers,
    "top_products" => $topProducts,
    "overdue_procurements" => $overdueProcurements,
    "procurement_gap" => $procurementGap
  ]
]);
?>