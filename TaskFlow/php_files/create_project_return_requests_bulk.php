<?php
require_once 'cors.php';
require_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

header('Content-Type: application/json');

function json_ok($data = []) {
  echo json_encode(["success" => true] + $data);
  exit;
}

function json_error($msg, $code = 400) {
  http_response_code($code);
  echo json_encode(["success" => false, "error" => $msg]);
  exit;
}

/* ----------------------------------------
   INPUT
----------------------------------------- */
$payload = json_decode(file_get_contents("php://input"), true);
if (!is_array($payload)) json_error("Invalid JSON payload");

$project_id   = (int)($payload["project_id"] ?? 0);
$requested_by = (int)($payload["requested_by"] ?? 0);
$items        = $payload["items"] ?? [];

if ($project_id <= 0) json_error("project_id required");
if ($requested_by <= 0) json_error("requested_by required");
if (!is_array($items) || count($items) === 0) {
  json_error("items array required");
}

$conn->begin_transaction();

try {
  $created_ids = [];

  foreach ($items as $item) {
    $order_item_id = (int)($item["order_item_id"] ?? 0);
    $product_id    = (int)($item["product_id"] ?? 0);
    $requested_qty = (float)($item["requested_qty"] ?? 0);
    $note          = trim($item["note"] ?? "");
    $cable_returns = $item["cable_returns"] ?? null;

    if ($order_item_id <= 0 || $product_id <= 0 || $requested_qty <= 0) {
      throw new Exception("Invalid item data in bulk request");
    }

    /* ========================================
       CREATE PROJECT RETURN REQUEST
    ======================================== */
    $stReq = $conn->prepare("
      INSERT INTO project_return_requests
        (project_id, order_item_id, product_id, requested_qty, requested_by, note, status)
      VALUES
        (?, ?, ?, ?, ?, ?, 'PENDING')
    ");
    $stReq->bind_param(
      "iiidis",
      $project_id,
      $order_item_id,
      $product_id,
      $requested_qty,
      $requested_by,
      $note
    );
    $stReq->execute();
    $request_id = $stReq->insert_id;
    $stReq->close();

    /* ========================================
       STORE CABLE ALLOCATIONS (if cable)
    ======================================== */
    if (is_array($cable_returns) && count($cable_returns) > 0) {
      foreach ($cable_returns as $cr) {
        $allocation_id = (int)($cr["allocation_id"] ?? 0);
        $piece_id      = (int)($cr["piece_id"] ?? 0);
        $returned_m    = (float)($cr["returned_m"] ?? 0);

        if ($allocation_id <= 0 || $piece_id <= 0 || $returned_m <= 0) {
          throw new Exception("Invalid cable return data");
        }

        $stCable = $conn->prepare("
          INSERT INTO project_return_request_cables
            (request_id, allocation_id, cable_piece_id, returned_m)
          VALUES
            (?, ?, ?, ?)
        ");
        $stCable->bind_param("iiid", $request_id, $allocation_id, $piece_id, $returned_m);
        $stCable->execute();
        $stCable->close();
      }
    }

    $created_ids[] = $request_id;
  }

// NOTIFY STOCK MANAGER (RETURN REQUESTED)

notifyProjectReturnRequested(
    $conn,
    $project_id,
    $requested_by,
    count($created_ids)
);


  $conn->commit();

  json_ok([
    "created_count" => count($created_ids),
    "request_ids" => $created_ids,
  ]);

} catch (Throwable $e) {
  $conn->rollback();
  json_error($e->getMessage(), 500);
}