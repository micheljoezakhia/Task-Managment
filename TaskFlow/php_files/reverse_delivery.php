<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "error" => $msg]);
    exit;
}

function json_ok($data = []) {
    echo json_encode(["success" => true] + $data);
    exit;
}

$input = json_decode(file_get_contents("php://input"), true) ?? [];

$procurement_id = (int)($input["procurement_id"] ?? 0);
$items = $input["items"] ?? [];

if ($procurement_id <= 0 || !is_array($items) || count($items) === 0) {
    json_error("Missing procurement_id or items");
}

$conn->begin_transaction();

try {
    /* -------------------------------------------------
       Lock procurement
    ------------------------------------------------- */
    $lock = $conn->prepare("
        SELECT id, status
        FROM procurements
        WHERE id = ?
        FOR UPDATE
    ");
    $lock->bind_param("i", $procurement_id);
    $lock->execute();
    $proc = $lock->get_result()->fetch_assoc();
    $lock->close();

    if (!$proc) {
        json_error("Procurement not found", 404);
    }

    if ($proc["status"] === "cancelled") {
        json_error("Cannot reverse a cancelled procurement", 409);
    }

    /* -------------------------------------------------
       Fetch procurement items with product details
    ------------------------------------------------- */
    $stmt = $conn->prepare("
        SELECT
            pi.id,
            pi.product_id,
            pi.ordered_qty,
            pi.received_qty,
            p.brand,
            p.name as product_name
        FROM procurement_items pi
        JOIN Products p ON pi.product_id = p.id
        WHERE pi.procurement_id = ?
        FOR UPDATE
    ");
    $stmt->bind_param("i", $procurement_id);
    $stmt->execute();
    $res = $stmt->get_result();

    $itemsMap = [];
    while ($row = $res->fetch_assoc()) {
        $itemsMap[(int)$row["product_id"]] = [
            "row_id"       => (int)$row["id"],
            "ordered_qty"  => (int)$row["ordered_qty"],
            "received_qty" => (int)$row["received_qty"],
            "brand"        => $row["brand"],
            "product_name" => $row["product_name"],
        ];
    }
    $stmt->close();

    if (empty($itemsMap)) {
        json_error("No items found for this procurement");
    }

    /* -------------------------------------------------
       Prepare statements
    ------------------------------------------------- */
    $updItem = $conn->prepare("
        UPDATE procurement_items
        SET received_qty = received_qty - ?
        WHERE id = ?
    ");

    $updProduct = $conn->prepare("
        UPDATE Products
        SET quantity = quantity - ?,
            provisional = provisional - ?
        WHERE id = ?
    ");

    $getCablePieces = $conn->prepare("
        SELECT id, length_m
        FROM CablePieces
        WHERE product_id = ? AND status = 'IN_STOCK'
        ORDER BY id DESC
    ");

    $deleteCablePiece = $conn->prepare("
        DELETE FROM CablePieces
        WHERE id = ?
    ");

    /* -------------------------------------------------
       Process each item to reverse
    ------------------------------------------------- */
    foreach ($items as $it) {
        $pid = (int)($it["product_id"] ?? 0);
        $returnQty = (float)($it["return_qty"] ?? 0);

        if ($pid <= 0 || $returnQty < 0) {
            json_error("Invalid return quantity");
        }

        if ($returnQty == 0) {
            continue; // Skip items with 0 return qty
        }

        if (!isset($itemsMap[$pid])) {
            json_error("Product does not belong to this procurement");
        }

        $itemData = $itemsMap[$pid];
        $received = $itemData["received_qty"];

        if ($returnQty > $received) {
            json_error("Return quantity ({$returnQty}) exceeds received quantity ({$received}) for '{$itemData['product_name']}'");
        }

        // 🔑 CABLE DETECTION
        $isCable = (strtolower(trim($itemData["brand"])) === 'cablecuts');

        /* -------------------------------------------------
           CABLE HANDLING: Remove cable pieces (LIFO - Last In First Out)
        ------------------------------------------------- */
        if ($isCable && $returnQty > 0) {
            $getCablePieces->bind_param("i", $pid);
            $getCablePieces->execute();
            $piecesResult = $getCablePieces->get_result();

            $pieces = [];
            while ($row = $piecesResult->fetch_assoc()) {
                $pieces[] = [
                    'id' => (int)$row['id'],
                    'length' => (float)$row['length_m']
                ];
            }

            if (empty($pieces)) {
                json_error("No cable pieces found to reverse for '{$itemData['product_name']}'");
            }

            // Calculate which pieces to remove (LIFO)
            $remaining = $returnQty;
            $piecesToDelete = [];
            $totalPiecesLength = 0;

            foreach ($pieces as $piece) {
                if ($remaining <= 0) break;

                $piecesToDelete[] = $piece['id'];
                $totalPiecesLength += $piece['length'];
                $remaining -= $piece['length'];
            }

            // Validate we have enough pieces
            if ($totalPiecesLength < $returnQty - 0.01) { // 0.01m tolerance
                json_error(
                    "Insufficient cable pieces to reverse {$returnQty}m for '{$itemData['product_name']}'. " .
                    "Available: {$totalPiecesLength}m"
                );
            }

            // Delete the cable pieces
            foreach ($piecesToDelete as $pieceId) {
                $deleteCablePiece->bind_param("i", $pieceId);
                $deleteCablePiece->execute();
            }
        }

        /* -------------------------------------------------
           Update procurement_items.received_qty (decrease)
        ------------------------------------------------- */
        $updItem->bind_param("di", $returnQty, $itemData["row_id"]);
        $updItem->execute();

        /* -------------------------------------------------
           Update product stock (decrease quantity AND provisional)
        ------------------------------------------------- */
        $updProduct->bind_param("ddi", $returnQty, $returnQty, $pid);
        $updProduct->execute();

        // Update local map for status determination
        $itemsMap[$pid]["received_qty"] -= $returnQty;
    }

    $updItem->close();
    $updProduct->close();
    $getCablePieces->close();
    $deleteCablePiece->close();

    /* -------------------------------------------------
       Update procurement status
       Check if all items are fully received after return
    ------------------------------------------------- */
    $allFullyReceived = true;
    foreach ($itemsMap as $row) {
        if ($row["received_qty"] < $row["ordered_qty"]) {
            $allFullyReceived = false;
            break;
        }
    }

    // If not all items are fully received, set to pending
    if (!$allFullyReceived) {
        $stmt = $conn->prepare("
            UPDATE procurements
            SET status = 'pending', delivered_date = NULL
            WHERE id = ?
        ");
        $stmt->bind_param("i", $procurement_id);
        $stmt->execute();
        $stmt->close();
    }

    $conn->commit();
    json_ok(["message" => "Items returned successfully"]);

} catch (Exception $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}