<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_error(string $msg, int $code = 404): void {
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
// Input
// ---------------------------
$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
if ($id <= 0) {
  json_error("Invalid appraisal id", 400);
}

// ---------------------------
// Fetch appraisal (includes signatures)
// ---------------------------
$sql = "
  SELECT
    a.*,
    e.username AS employee_name,
    s.username AS supervisor_name,
    c.username AS created_by_name,
    t.name AS team_name
  FROM employee_appraisals a
  LEFT JOIN Users e ON e.id = a.employee_id
  LEFT JOIN Users s ON s.id = a.supervisor_id
  LEFT JOIN Users c ON c.id = a.created_by
  LEFT JOIN Teams t ON t.id = a.team_id
  WHERE a.id = ?
  LIMIT 1
";

$stmt = $conn->prepare($sql);
if (!$stmt) {
  json_error("Prepare failed", 500);
}

$stmt->bind_param("i", $id);
$stmt->execute();

$appraisal = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$appraisal) {
  json_error("Appraisal not found", 404);
}

// ---------------------------
// Fetch scores
// ---------------------------
$sqlScores = "
  SELECT category_key, score
  FROM employee_appraisal_scores
  WHERE appraisal_id = ?
  ORDER BY category_key
";

$stmt2 = $conn->prepare($sqlScores);
if (!$stmt2) {
  json_error("Prepare failed (scores)", 500);
}

$stmt2->bind_param("i", $id);
$stmt2->execute();

$resScores = $stmt2->get_result();
$scores = [];

while ($row = $resScores->fetch_assoc()) {
  $scores[$row['category_key']] = (int)$row['score'];
}

$stmt2->close();

// ---------------------------
// Response
// ---------------------------
json_ok([
  "appraisal" => $appraisal, // includes appraiser_signature, appraisee_signature, signed_at timestamps
  "scores"    => $scores
]);