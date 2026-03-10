<?php
require_once 'cors.php';
require_once 'db_connection.php';

function json_error($m,$c=400){ http_response_code($c); echo json_encode(["success"=>false,"error"=>$m]); exit; }
function json_ok($d=[]){ echo json_encode(["success"=>true]+$d); exit; }

$payload = $_POST;
if (empty($payload)) { $payload = json_decode(file_get_contents('php://input'), true) ?? []; }

$productId = (int)($payload['product_id'] ?? 0);
$delta     = (int)($payload['delta'] ?? 0); // +/- allowed
$actor     = $payload['actor'] ?? 'system';
$reason    = $payload['reason'] ?? 'Manual adjustment';

if ($productId<=0 || $delta===0) json_error("product_id and non-zero delta are required");

$conn->begin_transaction();
try {
  $stmtMov = $conn->prepare("
    INSERT INTO inventory_movements (product_id, inv_order_item_id, movement_type, delta, reason, created_by)
    VALUES (?, NULL, 'ADJUSTMENT', ?, ?, ?)
  ");
  $stmtMov->bind_param("iiss", $productId, $delta, $reason, $actor);
  $stmtMov->execute(); $stmtMov->close();

  $stmtProd = $conn->prepare("UPDATE Products SET quantity = quantity + ? WHERE id = ?");
  $stmtProd->bind_param("ii", $delta, $productId);
  $stmtProd->execute(); $stmtProd->close();

  $conn->commit();
  json_ok(["adjusted"=>$delta]);
} catch (Throwable $e) {
  $conn->rollback();
  json_error($e->getMessage(), 500);
}
