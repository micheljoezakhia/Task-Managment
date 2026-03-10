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

/* ---------------------------
   Parse payload
---------------------------- */
$payload = $_POST;
if (empty($payload)) {
    $payload = json_decode(file_get_contents('php://input'), true) ?? [];
}

$itemId    = (int)($payload['inv_order_item_id'] ?? 0);
$returnQty = (float)($payload['return_qty'] ?? 0);
$actor     = $payload['actor'] ?? 'system';

// Cable-specific return data
$cableReturns = $payload['cable_returns'] ?? null;

if ($itemId <= 0 || $returnQty <= 0) {
    json_error("inv_order_item_id and return_qty are required");
}

$conn->begin_transaction();

try {

    /* ======================================================
       CABLE DETECTION (ADDITIVE ONLY)
    ====================================================== */
    $stIsCable = $conn->prepare("
        SELECT p.brand, p.id AS product_id
        FROM inv_order_items i
        JOIN Products p ON p.id = i.product_id
        WHERE i.id = ?
    ");
    $stIsCable->bind_param("i", $itemId);
    $stIsCable->execute();
    $rowCable = $stIsCable->get_result()->fetch_assoc();
    $stIsCable->close();

    $isCableByProduct = ($rowCable && ($rowCable['brand'] ?? '') === 'CableCuts');
    $productId = (int)($rowCable['product_id'] ?? 0);

    /* ========================================
       CHECK ALLOCATIONS
    ========================================= */
    $stCheckCable = $conn->prepare("
        SELECT COUNT(*) AS alloc_count
        FROM OrderItemCableAllocations
        WHERE order_item_id = ?
    ");
    $stCheckCable->bind_param("i", $itemId);
    $stCheckCable->execute();
    $cableCheck = $stCheckCable->get_result()->fetch_assoc();
    $stCheckCable->close();

    $hasAllocations = ((int)($cableCheck['alloc_count'] ?? 0) > 0);

    /* ========================================
       CABLE RETURN LOGIC (PHYSICAL SPLIT)
    ========================================= */
    if ($isCableByProduct && $hasAllocations) {

        if (!is_array($cableReturns) || count($cableReturns) === 0) {
            throw new Exception("Cable returns require cable_returns array");
        }

        $totalCableReturn = 0.0;

        foreach ($cableReturns as $cr) {
            $pieceId   = (int)($cr['piece_id'] ?? 0);
            $returnedM = (float)($cr['returned_m'] ?? 0);

            if ($pieceId <= 0 || $returnedM <= 0) {
                throw new Exception("Invalid cable return data");
            }

            $totalCableReturn += $returnedM;

            /* 🔒 Lock allocation */
            $stAlloc = $conn->prepare("
                SELECT id, issued_m, returned_m
                FROM OrderItemCableAllocations
                WHERE order_item_id = ? AND cable_piece_id = ?
                FOR UPDATE
            ");
            $stAlloc->bind_param("ii", $itemId, $pieceId);
            $stAlloc->execute();
            $alloc = $stAlloc->get_result()->fetch_assoc();
            $stAlloc->close();

            if (!$alloc) {
                throw new Exception("Allocation not found for piece $pieceId");
            }

            $issued   = (float)$alloc['issued_m'];
            $returned = (float)$alloc['returned_m'];
            $newReturned = $returned + $returnedM;

            if ($newReturned > $issued) {
                throw new Exception("Cannot return more than issued for piece $pieceId");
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
            $stNewPiece->bind_param("id", $productId, $returnedM);
            $stNewPiece->execute();
            $stNewPiece->close();
            /* 🔁 SYNC PHYSICAL STOCK → PRODUCTS (RETURNED PIECE) */
            $stSync = $conn->prepare("
                UPDATE Products
                SET quantity = quantity + ?
                WHERE id = ?
            ");
            $stSync->bind_param("di", $returnedM, $productId);
            $stSync->execute();
            $stSync->close();

            /* Optional: release original piece if fully returned */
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
         $returnQty = $totalCableReturn;
    }

    /* ========================================
       EXISTING LOGIC (UNCHANGED)
    ========================================= */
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

    $issuedQty   = (float)$item['issued_qty'];
    $returnedQty = (float)$item['returned_qty'];
    $requested   = (float)$item['quantity'];

    $maxReturnable = $issuedQty - $returnedQty;
    if ($maxReturnable <= 0) {
        throw new Exception("Nothing returnable for this line");
    }

    $ret = min($returnQty, $maxReturnable);

    /* Inventory movement */
    $stMov = $conn->prepare("
        INSERT INTO inventory_movements
            (product_id, inv_order_item_id, movement_type, delta, reason, created_by)
        VALUES (?, ?, 'RETURN', ?, 'Return from order', ?)
    ");
    $stMov->bind_param(
        "iids",
        $item['product_id'],
        $itemId,
        $ret,
        $actor
    );
    $stMov->execute();
    $stMov->close();

    /* Restore REAL stock (NON-CABLE ONLY) */
    if (!$isCableByProduct) {
        $stProd = $conn->prepare("
            UPDATE Products
            SET quantity = quantity + ?
            WHERE id = ?
        ");
        $stProd->bind_param("di", $ret, $item['product_id']);
        $stProd->execute();
        $stProd->close();
    }

    /* Provisional reconciliation */
    $effectiveBefore = $issuedQty - $returnedQty;
    $effectiveAfter  = $issuedQty - ($returnedQty + $ret);

    $reservedBefore = max($requested - $effectiveBefore, 0);
    $reservedAfter  = max($requested - $effectiveAfter, 0);

    $deltaProv = $reservedBefore - $reservedAfter;

    if ($deltaProv > 0 && !$isCableByProduct) {
        $stProv = $conn->prepare("
            UPDATE Products
            SET provisional = provisional + ?
            WHERE id = ?
        ");
        $stProv->bind_param("ii", $deltaProv, $item['product_id']);
        $stProv->execute();
        $stProv->close();
    }

    /* Update order line */
    $newReturned = $returnedQty + $ret;

    $itemStatus =
        ($newReturned >= $issuedQty) ? 'RETURNED'
        : (($issuedQty > 0) ? 'PARTIAL' : 'REQUESTED');

    $stItem = $conn->prepare("
        UPDATE inv_order_items
        SET returned_qty = ?, status = ?
        WHERE id = ?
    ");
    $stItem->bind_param("dsi", $newReturned, $itemStatus, $itemId);
    $stItem->execute();
    $stItem->close();

    $conn->commit();
    
    json_ok([
        "returned" => $ret,
        "effective_issued" => $effectiveAfter,
        "item_status" => $itemStatus
    ]);

} catch (Throwable $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}
