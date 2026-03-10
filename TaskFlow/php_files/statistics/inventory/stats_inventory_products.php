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
$brand   = $_GET['brand'] ?? null;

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

$orderJoin = "";
$orderWhere = $isAllTime ? "WHERE 1=1 " : "WHERE DATE(o.order_date) BETWEEN ? AND ? ";
$params = $isAllTime ? [] : [$from, $to];
$types = $isAllTime ? "" : "ss";

if ($scope === 'all') {
}
elseif ($scope === 'user') {
  $orderWhere .= "AND o.user_id = ? ";
  $params[] = (int)$scopeId;
  $types .= "i";
}
elseif ($scope === 'team') {
  $orderJoin = "INNER JOIN UserTeams ut ON ut.user_id = o.user_id";
  $orderWhere .= "AND ut.team_id = ? ";
  $params[] = (int)$teamId;
  $types .= "i";

  if ($scopeId != $teamId) {
    $orderWhere .= "AND o.user_id = ? ";
    $params[] = (int)$scopeId;
    $types .= "i";
  }
}

// ============================================================================
// 1. INVENTORY HEALTH
// ============================================================================

$healthSql = "
  SELECT
    COUNT(*) AS total_products,
    SUM(CASE WHEN quantity > 0 THEN 1 ELSE 0 END) AS in_stock,
    SUM(CASE WHEN quantity = 0 THEN 1 ELSE 0 END) AS out_of_stock,
    SUM(CASE WHEN quantity > 0 AND quantity <= 10 THEN 1 ELSE 0 END) AS low_stock,
    AVG(CASE WHEN quantity > 0 THEN ABS(quantity - provisional) ELSE NULL END) AS avg_stock_difference,
    SUM(quantity) AS total_quantity,
    SUM(provisional) AS total_provisional
  FROM Products
";

$healthStmt = $conn->prepare($healthSql);
$healthStmt->execute();
$healthResult = $healthStmt->get_result()->fetch_assoc();
$healthStmt->close();

$stockAccuracy = 100;
if ($healthResult['total_provisional'] > 0) {
  $stockAccuracy = round(($healthResult['total_quantity'] / $healthResult['total_provisional']) * 100, 1);
}

// ============================================================================
// 2. TOP PRODUCTS - Most Issued
// ============================================================================

$brandFilter = "";
$issuedParams = $params;
$issuedTypes = $types;

if (!empty($brand) && $brand !== 'all') {
  $brandFilter = "AND p.brand = ? ";
  $issuedParams[] = $brand;
  $issuedTypes .= "s";
}

$topIssuedSql = "
  SELECT
    p.id,
    p.name,
    p.brand,
    p.category,
    p.subcategory,
    SUM(oi.issued_qty) AS total_issued,
    COUNT(DISTINCT oi.order_id) AS order_count
  FROM inv_order_items oi
  INNER JOIN Products p ON p.id = oi.product_id
  INNER JOIN inv_orders o ON o.id = oi.order_id
  $orderJoin
  $orderWhere
  $brandFilter
  GROUP BY p.id, p.name, p.brand, p.category, p.subcategory
  ORDER BY total_issued DESC
  LIMIT 50
";

$topIssuedStmt = $conn->prepare($topIssuedSql);
if (!empty($issuedParams)) {
  $topIssuedStmt->bind_param($issuedTypes, ...$issuedParams);
}
$topIssuedStmt->execute();
$topIssuedResult = $topIssuedStmt->get_result();

$topIssued = [];
while ($row = $topIssuedResult->fetch_assoc()) {
  $topIssued[] = [
    "product_id" => (int)$row["id"],
    "name" => $row["name"],
    "brand" => $row["brand"],
    "category" => $row["category"],
    "subcategory" => $row["subcategory"],
    "total_issued" => (float)$row["total_issued"],
    "order_count" => (int)$row["order_count"]
  ];
}
$topIssuedStmt->close();

// ============================================================================
// 3. TOP PRODUCTS - Most Requested
// ============================================================================

$requestedParams = $params;
$requestedTypes = $types;

if (!empty($brand) && $brand !== 'all') {
  $requestedParams[] = $brand;
  $requestedTypes .= "s";
}

$topRequestedSql = "
  SELECT
    p.id,
    p.name,
    p.brand,
    p.category,
    p.subcategory,
    SUM(oi.quantity) AS total_requested,
    COUNT(DISTINCT oi.order_id) AS order_count
  FROM inv_order_items oi
  INNER JOIN Products p ON p.id = oi.product_id
  INNER JOIN inv_orders o ON o.id = oi.order_id
  $orderJoin
  $orderWhere
  $brandFilter
  GROUP BY p.id, p.name, p.brand, p.category, p.subcategory
  ORDER BY total_requested DESC
  LIMIT 50
";

$topRequestedStmt = $conn->prepare($topRequestedSql);
if (!empty($requestedParams)) {
  $topRequestedStmt->bind_param($requestedTypes, ...$requestedParams);
}
$topRequestedStmt->execute();
$topRequestedResult = $topRequestedStmt->get_result();

$topRequested = [];
while ($row = $topRequestedResult->fetch_assoc()) {
  $topRequested[] = [
    "product_id" => (int)$row["id"],
    "name" => $row["name"],
    "brand" => $row["brand"],
    "category" => $row["category"],
    "subcategory" => $row["subcategory"],
    "total_requested" => (float)$row["total_requested"],
    "order_count" => (int)$row["order_count"]
  ];
}
$topRequestedStmt->close();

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
// 5. STOCK ISSUES & ALERTS - High Return Rate Only
// ============================================================================
$returnRateSql = "
  SELECT
    p.id,
    p.name,
    p.brand,
    p.category,
    SUM(oi.issued_qty) AS total_issued,
    SUM(oi.returned_qty) AS total_returned,
    COUNT(DISTINCT oi.order_id) AS order_count
  FROM inv_order_items oi
  INNER JOIN Products p ON p.id = oi.product_id
  INNER JOIN inv_orders o ON o.id = oi.order_id
  $orderJoin
  $orderWhere
  AND oi.issued_qty > 0
  GROUP BY p.id, p.name, p.brand, p.category
  HAVING SUM(oi.returned_qty) > 0
  ORDER BY (SUM(oi.returned_qty) / SUM(oi.issued_qty)) DESC
  LIMIT 10
";

$returnStmt = $conn->prepare($returnRateSql);
if (!empty($params)) {
  $returnStmt->bind_param($types, ...$params);
}
$returnStmt->execute();
$returnResult = $returnStmt->get_result();

$highReturnRate = [];
while ($row = $returnResult->fetch_assoc()) {
  $returnRate = $row["total_issued"] > 0
    ? round(($row["total_returned"] / $row["total_issued"]) * 100, 1)
    : 0;

  $highReturnRate[] = [
    "product_id" => (int)$row["id"],
    "name" => $row["name"],
    "brand" => $row["brand"],
    "category" => $row["category"],
    "total_issued" => (float)$row["total_issued"],
    "total_returned" => (float)$row["total_returned"],
    "return_rate" => $returnRate,
    "order_count" => (int)$row["order_count"]
  ];
}
$returnStmt->close();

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
    "selected_brand" => $brand ?? "all",

    "inventory_health" => [
      "total_products" => (int)($healthResult["total_products"] ?? 0),
      "in_stock" => (int)($healthResult["in_stock"] ?? 0),
      "out_of_stock" => (int)($healthResult["out_of_stock"] ?? 0),
      "low_stock" => (int)($healthResult["low_stock"] ?? 0),
      "stock_accuracy" => $stockAccuracy,
      "total_quantity" => (float)($healthResult["total_quantity"] ?? 0),
      "total_provisional" => (float)($healthResult["total_provisional"] ?? 0)
    ],

    "all_brands" => $allBrands,

    "top_products" => [
      "most_issued" => $topIssued,
      "most_requested" => $topRequested
    ],

    "stock_issues" => [
      "high_return_rate" => $highReturnRate
    ]
  ]
]);
?>