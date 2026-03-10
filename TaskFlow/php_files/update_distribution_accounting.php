<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function fail($m, $c = 400) {
    http_response_code($c);
    echo json_encode(["success" => false, "message" => $m]);
    exit;
}

function ok($d = []) {
    echo json_encode(["success" => true] + $d);
    exit;
}

/* ---------------------------
   1. Validate input
---------------------------- */
$input = $_POST ?: json_decode(file_get_contents('php://input'), true);

$distribution_id   = (int)($input['distribution_id'] ?? 0);
$accounting_status = $input['accounting_status'] ?? null;

if ($distribution_id <= 0) {
    fail("Invalid distribution_id");
}

$allowed_statuses = ['pending', 'invoice_written', 'customer_signed'];
if (!$accounting_status || !in_array($accounting_status, $allowed_statuses, true)) {
    fail("Invalid accounting_status");
}

/* ---------------------------
   2. Update accounting status
---------------------------- */
$stmt = $conn->prepare("
    UPDATE Distributions
    SET accounting_status = ?
    WHERE id = ?
");

$stmt->bind_param("si", $accounting_status, $distribution_id);
$stmt->execute();

if ($stmt->affected_rows < 0) {
    $stmt->close();
    fail("Failed to update accounting status");
}

$stmt->close();

ok([
    "distribution_id" => $distribution_id,
    "accounting_status" => $accounting_status
]);
