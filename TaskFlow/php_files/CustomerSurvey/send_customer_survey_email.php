<?php
require_once '../cors.php';
require_once '../db_connection.php';
require_once __DIR__ . '/../mailer.php';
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

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error("Invalid request method", 405);
}

/* ============================================================
   Auth (optional but professional)
============================================================ */
$sender_user_id = $_SERVER['HTTP_X_USER_ID'] ?? null;
$sender_user_id = $sender_user_id ? (int)$sender_user_id : null;

/* ============================================================
   Input
============================================================ */
$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    json_error("Invalid JSON body");
}

$customer_id = (int)($data['customer_id'] ?? 0);
if ($customer_id <= 0) {
    json_error("Invalid customer_id");
}

/* ============================================================
   Load customer
============================================================ */
$stmt = $conn->prepare("
    SELECT name, email
    FROM Customers
    WHERE id = ?
    LIMIT 1
");
$stmt->bind_param("i", $customer_id);
$stmt->execute();
$customer = $stmt->get_result()->fetch_assoc();

if (!$customer || empty($customer['email'])) {
    json_error("Customer email not found");
}

/* ============================================================
   Create survey
============================================================ */
$token = bin2hex(random_bytes(32));
$expires_at = (new DateTime("+14 days"))->format("Y-m-d H:i:s");

$stmt = $conn->prepare("
    INSERT INTO customer_surveys
      (customer_id, token, channel, sent_to, expires_at)
    VALUES (?, ?, 'email', ?, ?)
");

$stmt->bind_param(
    "isss",
    $customer_id,
    $token,
    $customer['email'],
    $expires_at
);

if (!$stmt->execute()) {
    json_error("Failed to create survey");
}

$survey_id = (int)$conn->insert_id;

/* ============================================================
   Build survey URL
============================================================ */
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$survey_url = rtrim($origin, '/') . '/TaskFlow/survey/' . $token;

/* ============================================================
   Send email
============================================================ */
try {
    $mail = getMailer();
    $mail->addAddress($customer['email'], $customer['name']);
    $mail->addBCC('michel@greenessencelebanon.com');
    $mail->Subject = "We’d love your feedback";
    $mail->Body = "
Hello {$customer['name']},

We’d appreciate it if you could take a moment to rate your experience with us.

👉 {$survey_url}

This survey will only take 1 minute.

Thank you!
";
    $mail->send();
} catch (Exception $e) {
    json_error("Email failed: " . $e->getMessage(), 500);
}

/* ============================================================
   Mark sent_at
============================================================ */
$stSent = $conn->prepare("
    UPDATE customer_surveys
    SET sent_at = NOW()
    WHERE id = ?
");
if ($stSent) {
    $stSent->bind_param("i", $survey_id);
    $stSent->execute();
    $stSent->close();
}

/* ============================================================
   🔔 Notify ADMINS
============================================================ */
notifyCustomerSurveySentAdmins(
    $conn,
    $survey_id,
    $customer_id,
    $customer['name'],
    "email",
    $customer['email'],
    $sender_user_id
);

json_ok([
    "survey_url" => $survey_url,
    "sent_to" => $customer['email']
]);
