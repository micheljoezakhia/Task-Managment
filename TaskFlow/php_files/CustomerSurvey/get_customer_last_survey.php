<?php
/**
 * Get Customer Last Survey Info
 * 
 * Endpoint: GET /api/CustomerSurvey/get_customer_last_survey.php?customer_id=X
 * 
 * Returns the last survey sent to a customer (regardless of completion status)
 * 
 * @version 1.0.0
 */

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
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_error("Invalid request method. Use GET.", 405);
}

/* ============================================================
   Input validation
============================================================ */
$customer_id = (int)($_GET['customer_id'] ?? 0);
if ($customer_id <= 0) {
    json_error("Invalid or missing customer_id");
}

/* ============================================================
   Get last survey for this customer
============================================================ */
$stmt = $conn->prepare("
    SELECT 
        id,
        created_at,
        status,
        completed_at
    FROM customer_surveys
    WHERE customer_id = ?
    ORDER BY created_at DESC
    LIMIT 1
");

$stmt->bind_param("i", $customer_id);

if (!$stmt->execute()) {
    json_error("Database error", 500);
}

$result = $stmt->get_result()->fetch_assoc();

/* ============================================================
   Return result
============================================================ */
if ($result) {
    json_ok([
        "has_survey" => true,
        "last_sent" => $result['created_at'],
        "status" => $result['status'],
        "completed_at" => $result['completed_at']
    ]);
} else {
    json_ok([
        "has_survey" => false,
        "last_sent" => null,
        "status" => null,
        "completed_at" => null
    ]);
}