<?php
require_once '../../cors.php';
require_once '../../db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_ok($data = []) {
  echo json_encode(["success" => true] + $data);
  exit;
}
function json_error($msg, $code = 400) {
  http_response_code($code);
  echo json_encode(["success" => false, "error" => $msg]);
  exit;
}

$timeframe = $_GET['timeframe'] ?? 'monthly'; // all | yearly | monthly | weekly | daily
$team_id   = isset($_GET['team_id']) ? (int)$_GET['team_id'] : null;
$user_id   = isset($_GET['user_id']) ? (int)$_GET['user_id'] : null;
$template_id = isset($_GET['template_id']) ? (int)$_GET['template_id'] : null;

$year  = isset($_GET['year']) ? (int)$_GET['year'] : null;   // optional
$month = isset($_GET['month']) ? (int)$_GET['month'] : null; // 1-12 optional
$week  = isset($_GET['week']) ? (int)$_GET['week'] : null;   // 1-53 optional (ISO week)
$day   = $_GET['day'] ?? null; // YYYY-MM-DD optional

$allowedTimeframes = ['all','yearly','monthly','weekly','daily'];
if (!in_array($timeframe, $allowedTimeframes, true)) {
  json_error("Invalid timeframe. Allowed: " . implode(", ", $allowedTimeframes));
}

if ($month !== null && ($month < 1 || $month > 12)) json_error("Invalid month. Must be 1-12.");
if ($week !== null && ($week < 1 || $week > 53)) json_error("Invalid week. Must be 1-53.");
if ($day !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $day)) json_error("Invalid day format. Use YYYY-MM-DD.");

try {
  /*
    Duration definition (in seconds):
    completed_at = t.updated_at (when status becomes Completed)
    started_at   = COALESCE(CONCAT(t.start_date, ' 00:00:00'), t.created_at)
  */
  $baseFrom = "
    FROM Tasks t
    LEFT JOIN TaskTemplates tt ON tt.id = t.template_id
    WHERE t.status = 'Completed'
      AND t.updated_at IS NOT NULL
      AND COALESCE(CONCAT(t.start_date, ' 00:00:00'), t.created_at) IS NOT NULL
      AND t.updated_at >= COALESCE(CONCAT(t.start_date, ' 00:00:00'), t.created_at)
  ";

  $where = [];
  $types = "";
  $binds = [];

  // Scope filters
  if ($team_id) {
    $where[] = "tt.team_id = ?";
    $types .= "i";
    $binds[] = $team_id;
  }
  if ($user_id) {
    $where[] = "t.assigned_to_user_id = ?";
    $types .= "i";
    $binds[] = $user_id;
  }
  if ($template_id) {
    $where[] = "t.template_id = ?";
    $types .= "i";
    $binds[] = $template_id;
  }

  // Date filters (based on completion timestamp t.updated_at)
  if ($year) {
    $where[] = "YEAR(t.updated_at) = ?";
    $types .= "i";
    $binds[] = $year;
  }
  if ($month) {
    $where[] = "MONTH(t.updated_at) = ?";
    $types .= "i";
    $binds[] = $month;
  }
  if ($week) {
    // ISO week mode=1
    $where[] = "WEEK(t.updated_at, 1) = ?";
    $types .= "i";
    $binds[] = $week;
  }
  if ($day) {
    $where[] = "DATE(t.updated_at) = ?";
    $types .= "s";
    $binds[] = $day;
  }

  $whereSql = count($where) ? (" AND " . implode(" AND ", $where)) : "";

  // Summary query
  $summarySql = "
    SELECT
      COUNT(*) AS completed_count,
      AVG(TIMESTAMPDIFF(SECOND, COALESCE(CONCAT(t.start_date,' 00:00:00'), t.created_at), t.updated_at)) AS avg_seconds
    $baseFrom
    $whereSql
  ";

  $stmt = $conn->prepare($summarySql);
  if (!$stmt) json_error("SQL prepare failed (summary).");
  if ($types !== "") $stmt->bind_param($types, ...$binds);
  $stmt->execute();
  $summaryRes = $stmt->get_result()->fetch_assoc();
  $stmt->close();

  $completedCount = (int)($summaryRes['completed_count'] ?? 0);
  $avgSeconds = $summaryRes['avg_seconds'] !== null ? (float)$summaryRes['avg_seconds'] : null;

  $summary = [
    "completedCount" => $completedCount,
    "avgDays" => $avgSeconds !== null ? round($avgSeconds / 86400, 2) : null,
    "avgHours" => $avgSeconds !== null ? round($avgSeconds / 3600, 2) : null,
  ];

  // Trend grouping expression
  // Note: we use completion date (t.updated_at) as the period anchor
  $periodExpr = "DATE_FORMAT(t.updated_at, '%Y-%m')"; // default monthly
  $orderExpr  = "period ASC";

  if ($timeframe === "all") {
    // Single bucket trend
    $periodExpr = "'all'";
    $orderExpr = "period ASC";
  } elseif ($timeframe === "yearly") {
    $periodExpr = "CAST(YEAR(t.updated_at) AS CHAR)";
  } elseif ($timeframe === "monthly") {
    $periodExpr = "DATE_FORMAT(t.updated_at, '%Y-%m')";
  } elseif ($timeframe === "weekly") {
    // ISO week label: YYYY-Www
    $periodExpr = "CONCAT(YEAR(t.updated_at), '-W', LPAD(WEEK(t.updated_at, 1), 2, '0'))";
  } elseif ($timeframe === "daily") {
    $periodExpr = "DATE(t.updated_at)";
  }

  $trendSql = "
    SELECT
      $periodExpr AS period,
      COUNT(*) AS completed_count,
      AVG(TIMESTAMPDIFF(SECOND, COALESCE(CONCAT(t.start_date,' 00:00:00'), t.created_at), t.updated_at)) AS avg_seconds
    $baseFrom
    $whereSql
    GROUP BY period
    ORDER BY $orderExpr
    LIMIT 400
  ";

  $stmt2 = $conn->prepare($trendSql);
  if (!$stmt2) json_error("SQL prepare failed (trend).");
  if ($types !== "") $stmt2->bind_param($types, ...$binds);
  $stmt2->execute();
  $trendRes = $stmt2->get_result();

  $trend = [];
  while ($row = $trendRes->fetch_assoc()) {
    $avgSec = $row['avg_seconds'] !== null ? (float)$row['avg_seconds'] : null;
    $trend[] = [
      "period" => $row['period'],
      "completedCount" => (int)$row['completed_count'],
      "avgDays" => $avgSec !== null ? round($avgSec / 86400, 2) : null,
      "avgHours" => $avgSec !== null ? round($avgSec / 3600, 2) : null,
    ];
  }
  $stmt2->close();

  json_ok([
    "data" => [
      "summary" => $summary,
      "trend" => $trend,
      "meta" => [
        "timeframe" => $timeframe,
        "filters" => [
          "team_id" => $team_id,
          "user_id" => $user_id,
          "template_id" => $template_id,
          "year" => $year,
          "month" => $month,
          "week" => $week,
          "day" => $day,
        ],
      ],
    ]
  ]);

} catch (Throwable $e) {
  json_error("Server error: " . $e->getMessage(), 500);
}
