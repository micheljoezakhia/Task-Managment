<?php
require_once '../cors.php';
require_once '../db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

/* ============================================================
   Helpers
============================================================ */
function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "message" => $msg]);
    exit;
}

function json_ok($data = []) {
    echo json_encode(["success" => true] + $data);
    exit;
}

/* ============================================================
   Basic auth guard (same pattern as rest of app)
============================================================ */
$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;
if (!$userId) {
    json_error("Unauthorized", 401);
}

/* ============================================================
   Filters
============================================================ */
$customer_id = (int)($_GET['customer_id'] ?? 0);
$from_date   = $_GET['from_date'] ?? null;
$to_date     = $_GET['to_date'] ?? null;

/* ============================================================
   Build query dynamically (safe)
============================================================ */
$sql = "
  SELECT
    s.id AS survey_id,
    s.created_at AS sent_at,
    s.completed_at,

    c.id AS customer_id,
    c.name AS customer_name,

    r.time_rating,
    r.quality_rating,
    r.niceness_rating,
    r.cleanliness_rating,
    r.notes,

    ROUND(
      (r.time_rating + r.quality_rating + r.niceness_rating + r.cleanliness_rating) / 4,
      2
    ) AS avg_rating

  FROM customer_surveys s
  JOIN customer_survey_responses r ON r.survey_id = s.id
  JOIN Customers c ON c.id = s.customer_id

  WHERE s.status = 'completed'
";

$params = [];
$types  = "";

/* Filters */
if ($customer_id > 0) {
    $sql .= " AND c.id = ?";
    $params[] = $customer_id;
    $types .= "i";
}

if ($from_date) {
    $sql .= " AND s.completed_at >= ?";
    $params[] = $from_date . " 00:00:00";
    $types .= "s";
}

if ($to_date) {
    $sql .= " AND s.completed_at <= ?";
    $params[] = $to_date . " 23:59:59";
    $types .= "s";
}

$sql .= " ORDER BY s.completed_at DESC";

$stmt = $conn->prepare($sql);
if ($params) {
    $stmt->bind_param($types, ...$params);
}

$stmt->execute();
$result = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

json_ok([
    "rows" => $result
]);
