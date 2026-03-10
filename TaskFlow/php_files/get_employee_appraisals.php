<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_error(string $msg, int $code = 400): void {
  http_response_code($code);
  echo json_encode([
    "success" => false,
    "error" => $msg
  ]);
  exit;
}

function json_ok(array $data): void {
  echo json_encode([
    "success" => true,
    "data" => $data
  ]);
  exit;
}

// ---------------------------
// Optional filters
// ---------------------------
$employee_id   = isset($_GET['employee_id']) ? (int)$_GET['employee_id'] : null;
$supervisor_id = isset($_GET['supervisor_id']) ? (int)$_GET['supervisor_id'] : null;
$limit         = isset($_GET['limit']) ? max(1, (int)$_GET['limit']) : 50;

// ---------------------------
// Build query dynamically
// ---------------------------
$where  = [];
$params = [];
$types  = "";

if ($employee_id) {
  $where[]  = "a.employee_id = ?";
  $params[] = $employee_id;
  $types   .= "i";
}

if ($supervisor_id) {
  $where[]  = "a.supervisor_id = ?";
  $params[] = $supervisor_id;
  $types   .= "i";
}

$sql = "
  SELECT
    a.id,
    a.employee_id,
    e.username AS employee_name,
    a.supervisor_id,
    s.username AS supervisor_name,
    a.team_id,
    t.name AS team_name,
    a.appraisal_type,
    a.appraisal_date,
    a.overall_rating,
    a.appraisee_agreement, -- ✅ NEW (safe, optional)
    a.locked,
    a.created_at
  FROM employee_appraisals a
  LEFT JOIN Users e ON e.id = a.employee_id
  LEFT JOIN Users s ON s.id = a.supervisor_id
  LEFT JOIN Teams t ON t.id = a.team_id
";

if ($where) {
  $sql .= " WHERE " . implode(" AND ", $where);
}

$sql .= " ORDER BY a.appraisal_date DESC, a.id DESC LIMIT ?";

$params[] = $limit;
$types   .= "i";

// ---------------------------
// Execute
// ---------------------------
$stmt = $conn->prepare($sql);
if (!$stmt) {
  json_error("Prepare failed", 500);
}

$stmt->bind_param($types, ...$params);
$stmt->execute();

$result = $stmt->get_result();
$rows   = [];

while ($row = $result->fetch_assoc()) {
  $rows[] = $row;
}

$stmt->close();

json_ok($rows);
