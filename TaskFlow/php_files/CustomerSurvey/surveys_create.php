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

$customer_id = (int)($data['customer_id'] ?? 0);
$channel     = $data['channel'] ?? 'manual';
$sent_to     = $data['sent_to'] ?? null;

if ($customer_id <= 0) {
    json_error("Invalid customer_id");
}

/* ============================================================
   Validate channel
============================================================ */
$allowedChannels = ['email', 'whatsapp', 'manual'];
if (!in_array($channel, $allowedChannels, true)) {
    json_error("Invalid channel");
}

/* ============================================================
   Verify customer exists
============================================================ */
$check = $conn->prepare("
    SELECT id
    FROM Customers
    WHERE id = ?
    LIMIT 1
");
$check->bind_param("i", $customer_id);
$check->execute();

if ($check->get_result()->num_rows === 0) {
    json_error("Customer not found", 404);
}

/* ============================================================
   Generate token + expiry (14 days)
============================================================ */
$token = bin2hex(random_bytes(32)); // 64 chars
$expires_at = (new DateTime("+14 days"))->format("Y-m-d H:i:s");

/* ============================================================
   Insert survey
============================================================ */
$stmt = $conn->prepare("
    INSERT INTO customer_surveys
      (customer_id, token, channel, sent_to, expires_at)
    VALUES (?, ?, ?, ?, ?)
");

$stmt->bind_param(
    "issss",
    $customer_id,
    $token,
    $channel,
    $sent_to,
    $expires_at
);

if (!$stmt->execute()) {
    json_error("Failed to create survey");
}

$survey_id = $stmt->insert_id;

/* ============================================================
   Build public URL
============================================================ */
/*
  We intentionally build a frontend-friendly URL.
  If your public route is /survey/:token in React,
  this is perfect.
*/
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$survey_url = rtrim($origin, '/') . '/survey/' . $token;

/* ============================================================
   Response
============================================================ */
json_ok([
    "survey_id"  => $survey_id,
    "token"      => $token,
    "expires_at" => $expires_at,
    "survey_url" => $survey_url
]);
