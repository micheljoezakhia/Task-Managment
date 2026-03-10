<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_error($msg, $code = 500) {
  http_response_code($code);
  echo json_encode(["success" => false, "message" => $msg]);
  exit;
}

try {
  $sql = "
    SELECT 
      status,
      COUNT(*) AS cnt
    FROM Distributions
    GROUP BY status
  ";

  $res1 = $conn->query($sql);
  if (!$res1) {
    json_error("Failed to fetch distribution status");
  }

  $statusCounts = [];
  while ($row = $res1->fetch_assoc()) {
    $statusCounts[$row['status']] = (int)$row['cnt'];
  }

  $sql2 = "
    SELECT 
      accounting_status,
      COUNT(*) AS cnt
    FROM Distributions
    GROUP BY accounting_status
  ";

  $res2 = $conn->query($sql2);
  if (!$res2) {
    json_error("Failed to fetch accounting status");
  }

  $accountingCounts = [];
  while ($row = $res2->fetch_assoc()) {
    $accountingCounts[$row['accounting_status']] = (int)$row['cnt'];
  }

  echo json_encode([
    "success" => true,
    "distribution_status" => [
      "pending"   => $statusCounts['pending']   ?? 0,
      "completed" => $statusCounts['completed'] ?? 0,
      "delivered" => $statusCounts['delivered'] ?? 0,
      "cancelled" => $statusCounts['cancelled'] ?? 0,
    ],
    "accounting_status" => [
      "pending"         => $accountingCounts['pending'] ?? 0,
      "invoice_written" => $accountingCounts['invoice_written'] ?? 0,
      "customer_signed" => $accountingCounts['customer_signed'] ?? 0,
    ]
  ]);

} catch (Throwable $e) {
  json_error("Server error: " . $e->getMessage());
}
