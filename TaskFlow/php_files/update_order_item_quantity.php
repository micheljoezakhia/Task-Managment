<?php
require_once 'cors.php';
require_once 'db_connection.php';

function json_error($m, $c = 400) {
    http_response_code($c);
    echo json_encode(["success" => false, "error" => $m]);
    exit;
}

function json_ok($d = []) {
    echo json_encode(["success" => true] + $d);
    exit;
}

/**
 * Recalculate order status:
 * Completed if no remaining qty
 */
function recalc_order_status(mysqli $conn, int $orderId) {
    $sql = "
        SELECT
          SUM(
            CASE
              WHEN status = 'Cancelled' THEN 0
              ELSE GREATEST(quantity - issued_qty, 0)
            END
          ) AS remaining
        FROM inv_order_items
        WHERE order_id = ?
    ";
    $st = $conn->prepare($sql);
    $st->bind_param("i", $orderId);
    $st->execute();
    $r = $st->get_result()->fetch_assoc();
    $st->close();

    $remaining = (float)($r['remaining'] ?? 0);

    $status = ($remaining <= 0.00001)
        ? 'Completed'
        : 'Pending';

    $st2 = $conn->prepare("
        UPDATE inv_orders
        SET status = ?, updated_at = NOW()
        WHERE id = ?
    ");
    $st2->bind_param("si", $status, $orderId);
    $st2->execute();
    $st2->close();

    return $status;
}

/* ---------------------------
   Parse payload
---------------------------- */
$payload = $_POST;
if (empty($payload)) {
    $payload = json_decode(file_get_contents('php://input'), true) ?? [];
}

$itemId = (int)($payload['inv_order_item_id'] ?? 0);
$newQty = (float)($payload['new_quantity'] ?? -1);  // ✅ FIX: was (int), column is decimal(10,2)
$actor  = $payload['actor'] ?? 'system';

if ($itemId <= 0 || $newQty < 0) {
    json_error("inv_order_item_id and new_quantity are required");
}

$conn->begin_transaction();

try {

    /* ----------------------------------------
       Lock order item + product
    ----------------------------------------- */
    $st = $conn->prepare("
        SELECT i.*, p.provisional
        FROM inv_order_items i
        JOIN Products p ON p.id = i.product_id
        WHERE i.id = ?
        FOR UPDATE
    ");
    $st->bind_param("i", $itemId);
    $st->execute();
    $item = $st->get_result()->fetch_assoc();
    $st->close();

    if (!$item) {
        throw new Exception("Order item not found");
    }

    $oldQty      = (float)$item['quantity'];
    $issuedQty   = (float)$item['issued_qty'];
    $returnedQty = (float)$item['returned_qty'];

    /* ----------------------------------------
       ✅ FIX: use effective issued (net of returns)
       as the true floor. Raw issued_qty never
       decreases, but returned units are back in
       stock — they no longer constrain the
       requested qty.
    ----------------------------------------- */
    $effectiveIssued = $issuedQty - $returnedQty;

    /* ----------------------------------------
       Business rule:
       Requested qty cannot be < what is actually
       still out (issued minus returned)
    ----------------------------------------- */
    if ($newQty < $effectiveIssued - 0.00001) {
        throw new Exception("Requested quantity cannot be less than effective issued quantity (issued − returned)");
    }

    /* ----------------------------------------
       Reservation delta calculation
       (Block 1 — normal reservation adjustment)
       
       ✅ FIX: uses effectiveIssued instead of
       raw issuedQty. "Reserved" means "how much
       of this order is still outstanding". That's
       requested minus what's actually still out,
       not requested minus cumulative issued.
    ----------------------------------------- */
    $reservedBefore = max($oldQty - $effectiveIssued, 0);
    $reservedAfter  = max($newQty - $effectiveIssued, 0);
    $deltaReserved  = $reservedAfter - $reservedBefore;

    /*
        deltaReserved > 0  → reserve more → provisional -= delta
        deltaReserved < 0  → release     → provisional += abs(delta)
    */

    if ($deltaReserved != 0) {
        $stProv = $conn->prepare("
            UPDATE Products
            SET provisional = provisional - ?
            WHERE id = ?
        ");
        $stProv->bind_param("di", $deltaReserved, $item['product_id']);
        $stProv->execute();
        $stProv->close();
    }

    /* ----------------------------------------
       Over-issued reconciliation fix (Block 2)
       
       ✅ FIX: uses effectiveIssued. Over-issue
       is when what's actually still out exceeds
       what was requested — not cumulative issued.
    ----------------------------------------- */
    $overIssuedBefore = max($effectiveIssued - $oldQty, 0);
    $overIssuedAfter  = max($effectiveIssued - $newQty, 0);

    $overIssuedResolved = $overIssuedBefore - $overIssuedAfter;

    if ($overIssuedResolved > 0) {
        $stOver = $conn->prepare("
            UPDATE Products
            SET provisional = provisional - ?
            WHERE id = ?
        ");
        $stOver->bind_param("di", $overIssuedResolved, $item['product_id']);
        $stOver->execute();
        $stOver->close();
    }

    /* ----------------------------------------
       Update order line (intent changes here)
    ----------------------------------------- */
    if ($effectiveIssued >= $newQty) {
        $itemStatus = 'ISSUED';
    } elseif ($effectiveIssued > 0) {
        $itemStatus = 'PARTIAL';
    } else {
        $itemStatus = 'REQUESTED';
    }

    $stItem = $conn->prepare("
        UPDATE inv_order_items
        SET quantity = ?, status = ?
        WHERE id = ?
    ");

    $stItem->bind_param("dsi", $newQty, $itemStatus, $itemId);
    $stItem->execute();
    $stItem->close();

    /* ----------------------------------------
       Update order header
    ----------------------------------------- */
    $orderStatus = recalc_order_status($conn, (int)$item['order_id']);

    $conn->commit();

    json_ok([
        "old_quantity"      => $oldQty,
        "new_quantity"      => $newQty,
        "issued_quantity"   => $issuedQty,
        "returned_quantity" => $returnedQty,
        "effective_issued"  => $effectiveIssued,
        "reservation_delta" => $deltaReserved,
        "item_status"       => $itemStatus,
        "order_status"      => $orderStatus
    ]);

} catch (Throwable $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}