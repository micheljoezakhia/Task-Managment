<?php
require_once 'cors.php';
require_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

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
 * Recalculate order status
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

/* ----------------------------------------
   Parse payload
----------------------------------------- */
$payload = $_POST;
if (empty($payload)) {
    $payload = json_decode(file_get_contents('php://input'), true) ?? [];
}

$itemId = (int)($payload['inv_order_item_id'] ?? 0);
$reason = trim($payload['reason'] ?? '');

if ($itemId <= 0) json_error("inv_order_item_id is required");

$conn->begin_transaction();

try {
    /* ----------------------------------------
       Lock item row
    ----------------------------------------- */
    $st = $conn->prepare("
        SELECT
            id,
            order_id,
            product_id,
            quantity,
            issued_qty,
            status
        FROM inv_order_items
        WHERE id = ?
        FOR UPDATE
    ");
    $st->bind_param("i", $itemId);
    $st->execute();
    $item = $st->get_result()->fetch_assoc();
    $st->close();

    if (!$item) {
        throw new Exception("Item not found");
    }

    if ($item['status'] === 'Cancelled') {
        throw new Exception("Item already cancelled");
    }

    if ((int)$item['issued_qty'] > 0) {
        throw new Exception("Cannot reject an item that has already been issued");
    }

    $orderId   = (int)$item['order_id'];
    $productId = (int)$item['product_id'];

    /* ----------------------------------------
       Restore provisional
    ----------------------------------------- */
    $restoreQty = (int)$item['quantity']; // issued_qty is 0 here

    $stP = $conn->prepare("
        UPDATE Products
        SET provisional = provisional + ?
        WHERE id = ?
    ");
    $stP->bind_param("ii", $restoreQty, $productId);
    $stP->execute();
    $stP->close();

    /* ----------------------------------------
       Cancel item
    ----------------------------------------- */
    $tag = $reason ? (" | Cancelled: " . $reason) : " | Cancelled";

    $stU = $conn->prepare("
        UPDATE inv_order_items
        SET status = 'Cancelled',
            notes  = CONCAT(COALESCE(notes, ''), ?)
        WHERE id = ?
    ");
    $stU->bind_param("si", $tag, $itemId);
    $stU->execute();
    $stU->close();

    /* ----------------------------------------
       Update order header
    ----------------------------------------- */
    $headerStatus = recalc_order_status($conn, $orderId);
// ----------------------------------------
// NOTIFY ORDER CREATOR (ITEM REJECTED)
// ----------------------------------------
notifyOrderItemRejected(
    $conn,
    $itemId,
    $reason ?: null
);
    $conn->commit();

    json_ok([
        "restored_provisional" => $restoreQty,
        "order_status"        => $headerStatus
    ]);

} catch (Throwable $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}
