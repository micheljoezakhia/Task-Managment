<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function json_error($m, $c = 400) {
  http_response_code($c);
  echo json_encode(["success" => false, "error" => $m]);
  exit;
}
function json_ok($d = []) {
  echo json_encode(["success" => true] + $d);
  exit;
}

/* ----------------------------------------
   Parse JSON
----------------------------------------- */
$payload = json_decode(file_get_contents("php://input"), true);
if (!is_array($payload)) json_error("Invalid JSON payload");

$project_id    = (int)($payload["project_id"] ?? 0);
$product_id    = (int)($payload["product_id"] ?? 0);
$requested_qty = (int)($payload["requested_qty"] ?? 0);
$note          = trim((string)($payload["note"] ?? ""));

/*
  Who is requesting?

  In your app you usually have userId in React (useAuth),
  so simplest/cleanest: require it explicitly.
*/
$requested_by  = (int)($payload["requested_by"] ?? 0);

if ($project_id <= 0) json_error("project_id is required");
if ($product_id <= 0) json_error("product_id is required");
if ($requested_qty <= 0) json_error("requested_qty must be > 0");
if ($requested_by <= 0) json_error("requested_by is required");

/* ----------------------------------------
   Transaction
----------------------------------------- */
$conn->begin_transaction();

try {

  /* ----------------------------------------
     1) Compute net issued for this project+product
        netIssued = SUM(issued_qty) - SUM(returned_qty)
  ----------------------------------------- */
  $st = $conn->prepare("
    SELECT
      COALESCE(SUM(oi.issued_qty), 0)   AS total_issued,
      COALESCE(SUM(oi.returned_qty), 0) AS total_returned
    FROM inv_order_items oi
    INNER JOIN inv_orders o ON o.id = oi.order_id
    WHERE o.project_id = ?
      AND oi.product_id = ?
  ");
  $st->bind_param("ii", $project_id, $product_id);
  $st->execute();
  $r = $st->get_result()->fetch_assoc();
  $st->close();

  $netIssued = max(0, ((int)$r["total_issued"]) - ((int)$r["total_returned"]));

  if ($netIssued <= 0) {
    throw new Exception("Nothing to return for this product on this project");
  }

  /* ----------------------------------------
     2) Subtract currently PENDING requested qty
        so we don't allow over-requesting.
  ----------------------------------------- */
  $st2 = $conn->prepare("
    SELECT COALESCE(SUM(requested_qty), 0) AS pending_requested
    FROM project_return_requests
    WHERE project_id = ?
      AND product_id = ?
      AND status = 'PENDING'
  ");
  $st2->bind_param("ii", $project_id, $product_id);
  $st2->execute();
  $r2 = $st2->get_result()->fetch_assoc();
  $st2->close();

  $pending = (int)$r2["pending_requested"];
  $availableToRequest = max(0, $netIssued - $pending);

  if ($requested_qty > $availableToRequest) {
    throw new Exception("Requested qty exceeds available. Available to request: {$availableToRequest}");
  }

  /* ----------------------------------------
     3) Insert request
  ----------------------------------------- */
  $st3 = $conn->prepare("
    INSERT INTO project_return_requests
      (project_id, product_id, requested_qty, status, requested_by, note)
    VALUES
      (?, ?, ?, 'PENDING', ?, ?)
  ");
  $noteParam = ($note === "") ? null : $note;
  $st3->bind_param("iiiis", $project_id, $product_id, $requested_qty, $requested_by, $noteParam);
  $st3->execute();
  $reqId = $st3->insert_id;
  $st3->close();

  $conn->commit();

  json_ok([
    "request_id" => $reqId,
    "project_id" => $project_id,
    "product_id" => $product_id,
    "requested_qty" => $requested_qty,
    "net_issued" => $netIssued,
    "pending_before" => $pending,
    "available_after" => $availableToRequest - $requested_qty,
    "status" => "PENDING"
  ]);

} catch (Throwable $e) {
  $conn->rollback();
  json_error($e->getMessage(), 500);
}
