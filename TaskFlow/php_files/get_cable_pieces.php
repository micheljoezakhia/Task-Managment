<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function fail($msg, $code=400) {
  http_response_code($code);
  echo json_encode(["success"=>false,"error"=>$msg]);
  exit;
}

$productId = (int)($_GET['product_id'] ?? 0);
if ($productId <= 0) fail("product_id required");

// (Optional but recommended) ensure it's actually a cable
$chk = $conn->prepare("SELECT id FROM Products WHERE id=? AND brand='CableCuts'");
$chk->bind_param("i",$productId);
$chk->execute();
if (!$chk->get_result()->fetch_assoc()) fail("Not a cable product");
$chk->close();

$stmt = $conn->prepare("
  SELECT id, length_m
  FROM CablePieces
  WHERE product_id = ?
    AND status = 'IN_STOCK'
    AND length_m > 0
  ORDER BY length_m DESC, id ASC
");
$stmt->bind_param("i", $productId);
$stmt->execute();
$res = $stmt->get_result();

$pieces = [];
$total = 0.0;

while ($r = $res->fetch_assoc()) {
  $len = (float)$r["length_m"];
  $pieces[] = ["id" => (int)$r["id"], "length_m" => $len];
  $total += $len;
}
$stmt->close();

echo json_encode([
  "success" => true,
  "pieces" => $pieces,
  "total_available_m" => $total
]);
