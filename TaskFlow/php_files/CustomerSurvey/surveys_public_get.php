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
   Method check
============================================================ */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    json_error("Invalid request method", 405);
}

/* ============================================================
   Input
============================================================ */
$token = $_GET['token'] ?? '';
if ($token === '') {
    json_error("Missing token");
}

/* ============================================================
   Load survey
============================================================ */
$stmt = $conn->prepare("
    SELECT
        s.id AS survey_id,
        s.status,
        s.expires_at,
        c.name AS customer_name
    FROM customer_surveys s
    JOIN Customers c ON c.id = s.customer_id
    WHERE s.token = ?
    LIMIT 1
");
$stmt->bind_param("s", $token);
$stmt->execute();
$survey = $stmt->get_result()->fetch_assoc();

if (!$survey) {
    json_error("Invalid survey link", 404);
}

/* ============================================================
   Status checks
============================================================ */
if ($survey['status'] !== 'pending') {
    json_error("Survey already completed or unavailable");
}

if ($survey['expires_at'] !== null) {
    $now = new DateTime();
    $expires = new DateTime($survey['expires_at']);

    if ($now > $expires) {
        json_error("Survey link has expired");
    }
}

/* ============================================================
   Survey criteria (hardcoded for now)
============================================================ */
$criteria = [
    [
        "key" => "time",
        "label" => "Service Completion Time"
    ],
    [
        "key" => "quality",
        "label" => "Quality of Work"
    ],
    [
        "key" => "niceness",
        "label" => "Friendliness & Professionalism"
    ],
    [
        "key" => "cleanliness",
        "label" => "Worksite Cleanliness"
    ]
];

/* ============================================================
   Response
============================================================ */
json_ok([
    "survey_id" => (int)$survey['survey_id'],
    "customer_name" => $survey['customer_name'],
    "criteria" => $criteria
]);
