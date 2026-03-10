<?php
require_once '../cors.php';
require_once '../db_connection.php';
require_once __DIR__ . '/../Notifications/notification_helpers.php';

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
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_error("Invalid request method", 405);
}

/* ============================================================
   Input
============================================================ */
$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    json_error("Invalid JSON body");
}

$token = $data['token'] ?? '';
$time_rating = (int)($data['time_rating'] ?? 0);
$quality_rating = (int)($data['quality_rating'] ?? 0);
$niceness_rating = (int)($data['niceness_rating'] ?? 0);
$cleanliness_rating = (int)($data['cleanliness_rating'] ?? 0);
$notes = trim($data['notes'] ?? '');

if ($token === '') {
    json_error("Missing token");
}

/* ============================================================
   Validate ratings (1–5)
============================================================ */
foreach ([
    'Time' => $time_rating,
    'Quality' => $quality_rating,
    'Niceness' => $niceness_rating,
    'Cleanliness' => $cleanliness_rating
] as $label => $value) {
    if ($value < 1 || $value > 5) {
        json_error("Invalid {$label} rating");
    }
}

/* ============================================================
   Load & lock survey
============================================================ */
$conn->begin_transaction();

$stmt = $conn->prepare("
    SELECT id, customer_id, status, expires_at
    FROM customer_surveys
    WHERE token = ?
    FOR UPDATE
");
$stmt->bind_param("s", $token);
$stmt->execute();
$survey = $stmt->get_result()->fetch_assoc();

if (!$survey) {
    $conn->rollback();
    json_error("Invalid survey link", 404);
}

if ($survey['status'] !== 'pending') {
    $conn->rollback();
    json_error("Survey already submitted or unavailable");
}

if ($survey['expires_at']) {
    if (new DateTime() > new DateTime($survey['expires_at'])) {
        $conn->rollback();
        json_error("Survey link has expired");
    }
}

$survey_id   = (int)$survey['id'];
$customer_id = (int)$survey['customer_id'];

/* ============================================================
   Insert response
============================================================ */
$stmt = $conn->prepare("
    INSERT INTO customer_survey_responses
      (survey_id, time_rating, quality_rating, niceness_rating, cleanliness_rating, notes, ip_address, user_agent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
");

$ip = $_SERVER['REMOTE_ADDR'] ?? null;
$ua = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255);

$stmt->bind_param(
    "iiiiisss",
    $survey_id,
    $time_rating,
    $quality_rating,
    $niceness_rating,
    $cleanliness_rating,
    $notes,
    $ip,
    $ua
);

if (!$stmt->execute()) {
    $conn->rollback();
    json_error("Failed to save survey response");
}

/* ============================================================
   Mark survey completed
============================================================ */
$update = $conn->prepare("
    UPDATE customer_surveys
    SET status = 'completed',
        completed_at = NOW()
    WHERE id = ?
");
$update->bind_param("i", $survey_id);

if (!$update->execute()) {
    $conn->rollback();
    json_error("Failed to finalize survey");
}

/* ============================================================
   Load customer (for notification)
============================================================ */
$stC = $conn->prepare("SELECT name FROM Customers WHERE id = ?");
$stC->bind_param("i", $customer_id);
$stC->execute();
$cust = $stC->get_result()->fetch_assoc();
$customer_name = $cust['name'] ?? 'Customer';
$stC->close();

$conn->commit();

/* ============================================================
   🔔 Notify ADMINS (survey completed)
============================================================ */
$avg_rating = (
    $time_rating +
    $quality_rating +
    $niceness_rating +
    $cleanliness_rating
) / 4;

notifyCustomerSurveyCompletedAdmins(
    $conn,
    $survey_id,
    $customer_id,
    $customer_name,
    $avg_rating
);

/* ============================================================
   Success
============================================================ */
json_ok([
    "message" => "Thank you for your feedback!"
]);
