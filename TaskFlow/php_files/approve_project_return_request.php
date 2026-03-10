<?php
require_once 'cors.php';
require_once 'db_connection.php';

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

$request_id   = (int)($payload["request_id"] ?? 0);
$approved_by  = (int)($payload["approved_by"] ?? 0);
$approved_qty = (float)($payload["approved_qty"] ?? 0);
$action       = strtoupper(trim($payload["action"] ?? "APPROVE"));

// Cable-specific return data
$cableReturns = $payload['cable_returns'] ?? null;

if ($request_id <= 0) json_error("request_id required");
if ($approved_by <= 0) json_error("approved_by required");

$conn->begin_transaction();

try {

  /* ----------------------------------------
     Lock request
  ----------------------------------------- */
  $st = $conn->prepare("
    SELECT r.*, p.brand
    FROM project_return_requests r
    INNER JOIN Products p ON p.id = r.product_id
    WHERE r.id = ?
    FOR UPDATE
  ");
  $st->bind_param("i", $request_id);
  $st->execute();
  $req = $st->get_result()->fetch_assoc();
  $st->close();

  if (!$req) throw new Exception("Return request not found");
  if ($req["status"] !== "PENDING") {
    throw new Exception("Request already processed");
  }

  /* ----------------------------------------
     REJECT
  ----------------------------------------- */
  if ($action === "REJECT") {
    $stRej = $conn->prepare("
      UPDATE project_return_requests
      SET status='REJECTED', approved_by=?, approved_at=NOW()
      WHERE id=?
    ");
    $stRej->bind_param("ii", $approved_by, $request_id);
    $stRej->execute();
    $stRej->close();

    $conn->commit();
    json_ok(["status" => "REJECTED"]);
  }

  /* ----------------------------------------
     APPROVE - Detect cable
  ----------------------------------------- */
  $approved_qty = ($approved_qty > 0)
    ? $approved_qty
    : (float)$req["requested_qty"];

  $isCable = (($req['brand'] ?? '') === 'CableCuts');
  $order_item_id = (int)($req['order_item_id'] ?? 0);

  if ($order_item_id <= 0) {
    throw new Exception("No order_item_id in return request - cannot process");
  }

  /* ========================================
     CABLE RETURN LOGIC
  ======================================== */
  if ($isCable && is_array($cableReturns) && count($cableReturns) > 0) {
    
    $totalCableReturn = 0.0;

    foreach ($cableReturns as $cr) {
      $allocationId = (int)($cr['allocation_id'] ?? 0);
      $pieceId      = (int)($cr['piece_id'] ?? 0);
      $returnedM    = (float)($cr['returned_m'] ?? 0);

      if ($allocationId <= 0 || $pieceId <= 0 || $returnedM <= 0) {
        throw new Exception("Invalid cable return data");
      }

      $totalCableReturn += $returnedM;

      /* 🔒 Lock allocation */
      $stAlloc = $conn->prepare("
        SELECT id, issued_m, returned_m
        FROM OrderItemCableAllocations
        WHERE id = ?
        FOR UPDATE
      ");
      $stAlloc->bind_param("i", $allocationId);
      $stAlloc->execute();
      $alloc = $stAlloc->get_result()->fetch_assoc();
      $stAlloc->close();

      if (!$alloc) {
        throw new Exception("Allocation #$allocationId not found");
      }

      $issued   = (float)$alloc['issued_m'];
      $returned = (float)$alloc['returned_m'];
      $newReturned = $returned + $returnedM;

      if ($newReturned > $issued) {
        throw new Exception("Cannot approve more than issued for allocation #$allocationId");
      }

      /* Update allocation */
      $stUpdAlloc = $conn->prepare("
        UPDATE OrderItemCableAllocations
        SET returned_m = ?
        WHERE id = ?
      ");
      $stUpdAlloc->bind_param("di", $newReturned, $alloc['id']);
      $stUpdAlloc->execute();
      $stUpdAlloc->close();

      /* 🔁 CREATE NEW PIECE FOR RETURNED METERS */
      $stNewPiece = $conn->prepare("
        INSERT INTO CablePieces (product_id, length_m, status)
        VALUES (?, ?, 'IN_STOCK')
      ");
      $stNewPiece->bind_param("id", $req['product_id'], $returnedM);
      $stNewPiece->execute();
      $newPieceId = $stNewPiece->insert_id;
      $stNewPiece->close();

      /* 🔁 SYNC PHYSICAL STOCK → PRODUCTS */
      $stSync = $conn->prepare("
        UPDATE Products
        SET quantity = quantity + ?
        WHERE id = ?
      ");
      $stSync->bind_param("di", $returnedM, $req['product_id']);
      $stSync->execute();
      $stSync->close();

      /* Mark original piece as consumed if fully returned */
      if ($newReturned >= $issued) {
        $stConsume = $conn->prepare("
          UPDATE CablePieces
          SET status = 'CONSUMED',
              reserved_order_item_id = NULL
          WHERE id = ?
        ");
        $stConsume->bind_param("i", $pieceId);
        $stConsume->execute();
        $stConsume->close();
      }
    }

    $approved_qty = $totalCableReturn;

  } else if (!$isCable) {
    /* ========================================
       NON-CABLE LOGIC
    ======================================== */
    
    // Get order item to validate
    $stItem = $conn->prepare("
      SELECT issued_qty, returned_qty
      FROM inv_order_items
      WHERE id = ?
      FOR UPDATE
    ");
    $stItem->bind_param("i", $order_item_id);
    $stItem->execute();
    $orderItem = $stItem->get_result()->fetch_assoc();
    $stItem->close();

    if (!$orderItem) {
      throw new Exception("Order item #$order_item_id not found");
    }

    $issued = (float)$orderItem['issued_qty'];
    $returned = (float)$orderItem['returned_qty'];
    $netIssued = max(0, $issued - $returned);

    if ($approved_qty > $netIssued) {
      throw new Exception("Approved qty ($approved_qty) exceeds net issued ($netIssued) for this order line");
    }

    /* Apply stock return */
    $stProd = $conn->prepare("
      UPDATE Products
      SET quantity = quantity + ?, provisional = provisional + ?
      WHERE id = ?
    ");
    $stProd->bind_param("ddi", $approved_qty, $approved_qty, $req["product_id"]);
    $stProd->execute();
    $stProd->close();

  } else {
    // Cable product but no cable_returns provided
    throw new Exception("Cable product requires cable_returns array");
  }

  /* ========================================
     UPDATE ORDER ITEM RETURNED QTY
  ======================================== */
  $stUpdItem = $conn->prepare("
    UPDATE inv_order_items
    SET returned_qty = returned_qty + ?
    WHERE id = ?
  ");
  $stUpdItem->bind_param("di", $approved_qty, $order_item_id);
  $stUpdItem->execute();
  $stUpdItem->close();

  // Update item status if needed
  $stCheckItem = $conn->prepare("
    SELECT issued_qty, returned_qty
    FROM inv_order_items
    WHERE id = ?
  ");
  $stCheckItem->bind_param("i", $order_item_id);
  $stCheckItem->execute();
  $itemCheck = $stCheckItem->get_result()->fetch_assoc();
  $stCheckItem->close();

  if ($itemCheck) {
    $newStatus = 
      ((float)$itemCheck['returned_qty'] >= (float)$itemCheck['issued_qty']) 
        ? 'RETURNED' 
        : 'PARTIAL';
    
    $stStatus = $conn->prepare("
      UPDATE inv_order_items
      SET status = ?
      WHERE id = ?
    ");
    $stStatus->bind_param("si", $newStatus, $order_item_id);
    $stStatus->execute();
    $stStatus->close();
  }

  /* ----------------------------------------
     Inventory movement
  ----------------------------------------- */
  $stMov = $conn->prepare("
    INSERT INTO inventory_movements
      (product_id, inv_order_item_id, movement_type, delta, reason, created_by)
    VALUES
      (?, ?, 'RETURN', ?, 'Project return approved', ?)
  ");
  $stMov->bind_param("iids", $req["product_id"], $order_item_id, $approved_qty, $approved_by);
  $stMov->execute();
  $stMov->close();

  /* ========================================
     HANDLE PARTIAL APPROVAL
  ======================================== */
  $requested_qty = (float)$req["requested_qty"];
  $remaining = $requested_qty - $approved_qty;

  // Mark current request as approved
  $stFin = $conn->prepare("
    UPDATE project_return_requests
    SET
      approved_qty = ?,
      status = 'APPROVED',
      approved_by = ?,
      approved_at = NOW()
    WHERE id = ?
  ");
  $stFin->bind_param("dii", $approved_qty, $approved_by, $request_id);
  $stFin->execute();
  $stFin->close();

  $new_request_id = null;

  // Create new pending request for remaining amount
  if ($remaining > 0.001) {
    $stRemaining = $conn->prepare("
      INSERT INTO project_return_requests
        (project_id, order_item_id, product_id, requested_qty, status, requested_by, note)
      VALUES
        (?, ?, ?, ?, 'PENDING', ?, ?)
    ");
    
    $remainingNote = $req['note'] 
      ? $req['note'] . " [Partial approval - remaining from request #{$request_id}]"
      : "Remaining amount from partially approved request #{$request_id}";
    
    $stRemaining->bind_param(
      "iiidis",
      $req['project_id'],
      $order_item_id,
      $req['product_id'],
      $remaining,
      $req['requested_by'],
      $remainingNote
    );
    $stRemaining->execute();
    $new_request_id = $stRemaining->insert_id;
    $stRemaining->close();

    // If cable, copy remaining allocations
    if ($isCable && is_array($cableReturns)) {
      // Get original cable data from project_return_request_cables
      $stOrigCables = $conn->prepare("
        SELECT allocation_id, cable_piece_id, returned_m
        FROM project_return_request_cables
        WHERE request_id = ?
      ");
      $stOrigCables->bind_param("i", $request_id);
      $stOrigCables->execute();
      $origCables = $stOrigCables->get_result()->fetch_all(MYSQLI_ASSOC);
      $stOrigCables->close();

      // Create map of approved amounts
      $approvedMap = [];
      foreach ($cableReturns as $cr) {
        $approvedMap[$cr['allocation_id']] = (float)($cr['returned_m'] ?? 0);
      }

      // Insert remaining cable data
      foreach ($origCables as $oc) {
        $allocId = (int)$oc['allocation_id'];
        $pieceId = (int)$oc['cable_piece_id'];
        $requested = (float)$oc['returned_m'];
        $approved = (float)($approvedMap[$allocId] ?? 0);
        $remainingM = $requested - $approved;

        if ($remainingM > 0.001) {
          $stNewCable = $conn->prepare("
            INSERT INTO project_return_request_cables
              (request_id, allocation_id, cable_piece_id, returned_m)
            VALUES (?, ?, ?, ?)
          ");
          $stNewCable->bind_param("iiid", $new_request_id, $allocId, $pieceId, $remainingM);
          $stNewCable->execute();
          $stNewCable->close();
        }
      }
    }
  }

  $conn->commit();

  json_ok([
    "status" => "APPROVED",
    "approved_qty" => $approved_qty,
    "remaining_qty" => $remaining,
    "new_request_id" => $new_request_id,
    "message" => $remaining > 0 
      ? "Partial approval processed. New request #{$new_request_id} created for remaining " . number_format($remaining, 2) . ($isCable ? 'm' : '')
      : "Full approval processed"
  ]);

} catch (Throwable $e) {
  $conn->rollback();
  error_log("❌ APPROVE ERROR: " . $e->getMessage());
  json_error($e->getMessage(), 500);
}