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
 * Completed if no remaining qty (remaining = max(requested - issued, 0))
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

$itemId   = (int)($payload['inv_order_item_id'] ?? 0);
$issueQty = (float)($payload['issue_qty'] ?? 0);
$actor    = $payload['actor'] ?? 'system';

// ✅ Cable-specific issue data (additive only)
$cableIssues = $payload['cable_issues'] ?? null;

if ($itemId <= 0 || $issueQty <= 0) {
    json_error("inv_order_item_id and issue_qty are required");
}

$conn->begin_transaction();

try {

    /* ======================================================
       ✅ CABLE DETECTION (ADDITIVE ONLY)
       - In the NEW flow, allocations may NOT exist yet.
       - Detect cable by Product metadata (brand === 'CableCuts')
       - This must NOT affect normal items in any way.
    ====================================================== */
    $stIsCable = $conn->prepare("
        SELECT p.brand
        FROM inv_order_items i
        JOIN Products p ON p.id = i.product_id
        WHERE i.id = ?
    ");
    $stIsCable->bind_param("i", $itemId);
    $stIsCable->execute();
    $rowCable = $stIsCable->get_result()->fetch_assoc();
    $stIsCable->close();

    $isCableByProduct = ($rowCable && ($rowCable['brand'] ?? '') === 'CableCuts');

    $stPid = $conn->prepare("
    SELECT product_id
    FROM inv_order_items
    WHERE id = ?
    ");
    $stPid->bind_param("i", $itemId);
    $stPid->execute();
    $itemRow = $stPid->get_result()->fetch_assoc();
    $stPid->close();

    $itemProductId = (int)($itemRow['product_id'] ?? 0);
    if ($itemProductId <= 0) throw new Exception("Invalid product for order item");

/* ======================================================
   ✅ NORMALIZE CABLE ISSUES
   - Allows creating pieces at issuing time
   - Ensures every entry ends with a REAL piece_id
====================================================== */

$normalizedCableIssues = null;

if (is_array($cableIssues)) {
    $normalizedCableIssues = [];

    foreach ($cableIssues as $ci) {
        $pieceId     = (int)($ci['piece_id'] ?? 0);
        $issuedM     = (float)($ci['issued_m'] ?? 0);
        $createPiece = (bool)($ci['create_piece'] ?? false);

        if ($issuedM <= 0) {
            throw new Exception("Invalid issued_m value");
        }

        // 🔒 Enforce CableCuts-only creation
        if (($createPiece || $pieceId <= 0) && !$isCableByProduct) {
            throw new Exception("Cannot create cable pieces for non-CableCuts products");
        }

        // ➕ Create piece on the fly
        if ($createPiece || $pieceId <= 0) {
            $stNewPiece = $conn->prepare("
                INSERT INTO CablePieces (product_id, length_m, status)
                VALUES (?, ?, 'IN_STOCK')
            ");
            $stNewPiece->bind_param("id", $itemProductId, $issuedM);
            $stNewPiece->execute();
            $pieceId = (int)$stNewPiece->insert_id;
            $stNewPiece->close();
            /* 🔁 SYNC PHYSICAL STOCK (ONLY WHEN NEW PIECE IS CREATED) */
            $stSync = $conn->prepare("
                UPDATE Products
                SET
                    quantity = quantity + ?,
                    provisional = provisional + ?
                WHERE id = ?
            ");
            $stSync->bind_param("ddi", $issuedM, $issuedM, $itemProductId);
            $stSync->execute();
            $stSync->close();
            
            if ($pieceId <= 0) {
                throw new Exception("Failed to create cable piece");
            }
        }
        $normalizedCableIssues[] = [
            'piece_id' => $pieceId,
            'issued_m' => $issuedM
        ];
    }
}

// 🔁 Replace original input
$cableIssues = $normalizedCableIssues;

    /* ========================================
       ✅ CABLE BRANCH (ADDITIVE ONLY)
       Check if this item has cable allocations
    ========================================= */
    $stCheckCable = $conn->prepare("
        SELECT COUNT(*) as alloc_count
        FROM OrderItemCableAllocations
        WHERE order_item_id = ?
    ");
    $stCheckCable->bind_param("i", $itemId);
    $stCheckCable->execute();
    $cableCheck = $stCheckCable->get_result()->fetch_assoc();
    $stCheckCable->close();

    $hasAllocations = ((int)($cableCheck['alloc_count'] ?? 0) > 0);

    /* ======================================================
       ✅ NEW FLOW SUPPORT (ADDITIVE ONLY)
       If item is a cable and allocations don't exist yet,
       create allocations at issuing time based on cable_issues.
       (Order creation no longer creates allocations.)
    ====================================================== */
    if ($isCableByProduct && !$hasAllocations) {

        if (!is_array($cableIssues) || count($cableIssues) === 0) {
            throw new Exception("Cable items require cable_issues array");
        }

        foreach ($cableIssues as $ci) {
            $pieceId = (int)($ci['piece_id'] ?? 0);
            $issuedM = (float)($ci['issued_m'] ?? 0);

            if ($issuedM <= 0) {
                throw new Exception("Invalid issued_m value");
            }

            // 🔒 Lock cable piece (must be in stock)
            $stPiece = $conn->prepare("
                SELECT id, product_id, length_m, status
                FROM CablePieces
                WHERE id = ? AND product_id = ? AND status = 'IN_STOCK'
                FOR UPDATE
            ");
            $stPiece->bind_param("ii", $pieceId, $itemProductId);
            $stPiece->execute();
            $piece = $stPiece->get_result()->fetch_assoc();
            $stPiece->close();

            if (!$piece) {
                throw new Exception("Cable piece $pieceId unavailable");
            }

            if ($issuedM > (float)$piece['length_m']) {
                throw new Exception("Issued meters exceed piece length for piece $pieceId");
            }

            // Reserve the piece for this order item
            $stReserve = $conn->prepare("
                UPDATE CablePieces
                SET status = 'RESERVED',
                    reserved_order_item_id = ?
                WHERE id = ?
            ");
            $stReserve->bind_param("ii", $itemId, $pieceId);
            $stReserve->execute();
            $stReserve->close();

            // Create allocation (requested_m defaults to what we plan to issue from this piece)
            $stAllocNew = $conn->prepare("
                INSERT INTO OrderItemCableAllocations
                    (order_item_id, cable_piece_id, requested_m, issued_m, returned_m)
                VALUES (?, ?, ?, 0.00, 0.00)
            ");
            $stAllocNew->bind_param("iid", $itemId, $pieceId, $issuedM);
            $stAllocNew->execute();
            $stAllocNew->close();
        }

        // refresh allocation existence for the logic below
        $hasAllocations = true;
    }

    /* ========================================
       ✅ CABLE ISSUE LOGIC (ADDITIVE ONLY)
       Run cable issuing ONLY when:
       - item is cable by product OR has allocations already
       (allocations may pre-exist from older orders / older flow)
    ========================================= */
    $isCable = ($isCableByProduct || $hasAllocations);
    if ($isCable && (!is_array($cableIssues) || count($cableIssues) === 0)) {
        throw new Exception("Cable items require cable_issues");
    }
    if ($isCable) {
        /* ----------------------------------------
           CABLE ISSUE LOGIC
        ----------------------------------------- */
        if (!is_array($cableIssues) || count($cableIssues) === 0) {
            throw new Exception("Cable items require cable_issues array");
        }

        foreach ($cableIssues as $ci) {
            $pieceId = (int)($ci['piece_id'] ?? 0);
            $issuedM = (float)($ci['issued_m'] ?? 0);

            if ($issuedM <= 0) {
                throw new Exception("Invalid issued_m value");
            }

            // 🔒 Lock allocation record
            $stAlloc = $conn->prepare("
                SELECT a.id, a.requested_m, a.issued_m
                FROM OrderItemCableAllocations a
                WHERE a.order_item_id = ? AND a.cable_piece_id = ?
                FOR UPDATE
            ");
            $stAlloc->bind_param("ii", $itemId, $pieceId);
            $stAlloc->execute();
            $alloc = $stAlloc->get_result()->fetch_assoc();
            $stAlloc->close();

            if (!$alloc) {
                // ✅ If allocation doesn't exist yet, create it now (new piece being added mid-order)

                // 1) Lock cable piece (must be IN_STOCK)
                $stPiece = $conn->prepare("
                    SELECT id, length_m, status
                    FROM CablePieces
                    WHERE id = ? AND product_id = ? AND status = 'IN_STOCK'
                    FOR UPDATE
                ");
                $stPiece->bind_param("ii", $pieceId, $itemProductId);
                $stPiece->execute();
                $piece = $stPiece->get_result()->fetch_assoc();
                $stPiece->close();

                if (!$piece) {
                    throw new Exception("Cable piece $pieceId unavailable (not IN_STOCK)");
                }

                if ($issuedM > (float)$piece["length_m"]) {
                    throw new Exception("Issued meters exceed piece length for piece $pieceId");
                }

                // 2) Reserve piece for this order item
                $stReserve = $conn->prepare("
                    UPDATE CablePieces
                    SET status = 'RESERVED', reserved_order_item_id = ?
                    WHERE id = ?
                ");
                $stReserve->bind_param("ii", $itemId, $pieceId);
                $stReserve->execute();
                $stReserve->close();

                // 3) Create allocation row for this new piece
                $stAllocNew = $conn->prepare("
                    INSERT INTO OrderItemCableAllocations
                        (order_item_id, cable_piece_id, requested_m, issued_m, returned_m)
                    VALUES (?, ?, ?, 0.00, 0.00)
                ");
                $stAllocNew->bind_param("iid", $itemId, $pieceId, $issuedM);
                $stAllocNew->execute();
                $stAllocNew->close();

                // 4) Re-fetch allocation (locked)
                $stAlloc = $conn->prepare("
                    SELECT a.id, a.requested_m, a.issued_m
                    FROM OrderItemCableAllocations a
                    WHERE a.order_item_id = ? AND a.cable_piece_id = ?
                    FOR UPDATE
                ");
                $stAlloc->bind_param("ii", $itemId, $pieceId);
                $stAlloc->execute();
                $alloc = $stAlloc->get_result()->fetch_assoc();
                $stAlloc->close();

                if (!$alloc) {
                    throw new Exception("Failed to create allocation for piece $pieceId");
                }
            }

            $currentIssued = (float)$alloc['issued_m'];
            $requested = (float)$alloc['requested_m'];

            // Calculate new issued amount
            $newIssued = $currentIssued + $issuedM;

            // Sanity check: can't issue more than requested
            if ($newIssued > $requested + 0.00001) {
                throw new Exception("Cannot issue more than requested for piece $pieceId");
            }

            // Update allocation issued_m
            $stUpdAlloc = $conn->prepare("
                UPDATE OrderItemCableAllocations
                SET issued_m = ?
                WHERE id = ?
            ");
            $stUpdAlloc->bind_param("di", $newIssued, $alloc['id']);
            $stUpdAlloc->execute();
            $stUpdAlloc->close();

            /* ============================================================
               🔨 CONSUME original piece
            ============================================================ */
            $stConsume = $conn->prepare("
                UPDATE CablePieces
                SET status = 'CONSUMED'
                WHERE id = ?
                  AND product_id = ?
                  AND reserved_order_item_id = ?
            ");
            $stConsume->bind_param("iii", $pieceId, $itemProductId, $itemId);
            $stConsume->execute();

            if ($stConsume->affected_rows !== 1) {
                $stConsume->close();
                throw new Exception("Failed to consume piece $pieceId (not reserved for this order item)");
            }
            $stConsume->close();

            /* ============================================================
               ✅ NEW: PARTIAL ISSUE → SPLIT REMAINDER
               If the stock manager issued less than the full piece length,
               the leftover meters become a brand-new IN_STOCK piece.
               No Products.quantity adjustment needed — the original piece's
               full length was already counted in stock; we're just splitting
               the physical piece into two logical records.
            ============================================================ */
            // Fetch the original piece's full length
            $stPieceLen = $conn->prepare("
                SELECT length_m FROM CablePieces WHERE id = ?
            ");
            $stPieceLen->bind_param("i", $pieceId);
            $stPieceLen->execute();
            $pieceRow = $stPieceLen->get_result()->fetch_assoc();
            $stPieceLen->close();

            $fullLength = (float)($pieceRow['length_m'] ?? 0);
            $remainder  = $fullLength - $issuedM;

            if ($remainder > 0.00001) {
                // Create remainder piece — IN_STOCK, unlinked, ready for future use
                $stRemainder = $conn->prepare("
                    INSERT INTO CablePieces (product_id, length_m, status, reserved_order_item_id)
                    VALUES (?, ?, 'IN_STOCK', NULL)
                ");
                $stRemainder->bind_param("id", $itemProductId, $remainder);
                $stRemainder->execute();
                $stRemainder->close();
            }
            /* ============================================================ */
        }
    }

    /* ========================================
       ✅ EXISTING LOGIC (UNCHANGED)
       Lock order item + product row
    ========================================= */
    $st = $conn->prepare("
        SELECT i.*, p.quantity AS real_quantity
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

    $orderedQty   = (float)$item['quantity'];     // requested qty (MUST NOT change on issue)
    $issuedBefore = (float)$item['issued_qty'];
    $issuedNow    = $issueQty;
    $issuedAfter  = $issuedBefore + $issuedNow;

    /* ----------------------------------------
       Inventory movement (ISSUE)
    ----------------------------------------- */
    $delta = -$issuedNow;

    $stMov = $conn->prepare("
        INSERT INTO inventory_movements
            (product_id, inv_order_item_id, movement_type, delta, reason, created_by)
        VALUES (?, ?, 'ISSUE', ?, 'Issue to order', ?)
    ");
    $stMov->bind_param(
        "iids",
        $item['product_id'],
        $itemId,
        $delta,
        $actor
    );
    $stMov->execute();
    $stMov->close();

    /* ----------------------------------------
       Update REAL stock (can go negative)
    ----------------------------------------- */
    $stProd = $conn->prepare("
        UPDATE Products
        SET quantity = quantity + ?
        WHERE id = ?
    ");
    $stProd->bind_param("di", $delta, $item['product_id']);
    $stProd->execute();
    $stProd->close();

    /* ----------------------------------------
       IMPORTANT BUSINESS RULE:
       - Provisional is reservation-based
       - Issuing does NOT change provisional
       - User reconciles later by editing requested qty
    ----------------------------------------- */

    /* ----------------------------------------
       Update order line (do NOT change quantity)
    ----------------------------------------- */
    if ($issuedAfter >= $orderedQty) {
        $itemStatus = 'ISSUED';
    } elseif ($issuedAfter > 0) {
        $itemStatus = 'PARTIAL';
    } else {
        $itemStatus = 'REQUESTED';
    }

    $stItem = $conn->prepare("
        UPDATE inv_order_items
        SET issued_qty = ?, status = ?
        WHERE id = ?
    ");
    $stItem->bind_param(
        "dsi",
        $issuedAfter,
        $itemStatus,
        $itemId
    );
    $stItem->execute();
    $stItem->close();

    /* ----------------------------------------
       Update order header status
    ----------------------------------------- */
    $orderStatus = recalc_order_status($conn, (int)$item['order_id']);

    /* ========================================
       ✅ AUTO-UPDATE DISTRIBUTION STATUS
       If order is now Completed and it's a DISTRIBUTION order,
       update the linked distribution to 'delivered'
    ======================================== */
    if ($orderStatus === 'Completed') {
        $stOrder = $conn->prepare("
            SELECT order_type, distribution_id
            FROM inv_orders
            WHERE id = ?
        ");
        $stOrder->bind_param("i", $item['order_id']);
        $stOrder->execute();
        $orderInfo = $stOrder->get_result()->fetch_assoc();
        $stOrder->close();

        if ($orderInfo && 
            $orderInfo['order_type'] === 'DISTRIBUTION' && 
            !empty($orderInfo['distribution_id'])) {
            
            $distributionId = (int)$orderInfo['distribution_id'];
            
            $stDist = $conn->prepare("
                UPDATE Distributions
                SET status = 'delivered'
                WHERE id = ?
            ");
            $stDist->bind_param("i", $distributionId);
            $stDist->execute();
            $stDist->close();
        }
    }

    $conn->commit();

    json_ok([
        "issued_now"    => $issuedNow,
        "issued_total"  => $issuedAfter,
        "requested_qty" => $orderedQty,
        "item_status"   => $itemStatus,
        "order_status"  => $orderStatus
    ]);

} catch (Throwable $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}