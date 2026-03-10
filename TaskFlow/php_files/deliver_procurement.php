<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "error" => $msg]);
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
       Lock procurement (prevent concurrent deliveries)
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
        json_error("Cannot deliver a cancelled procurement", 409);
    }

    /* -------------------------------------------------
       Fetch items with ordered + received + product details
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
        SET received_qty = received_qty + ?
        WHERE id = ?
    ");

    $updProduct = $conn->prepare("
        UPDATE Products
        SET quantity = quantity + ?
        WHERE id = ?
    ");

    $insertCablePiece = $conn->prepare("
        INSERT INTO CablePieces (product_id, length_m, status)
        VALUES (?, ?, 'IN_STOCK')
    ");

    /* -------------------------------------------------
       Process each delivered item
    ------------------------------------------------- */
    foreach ($items as $it) {
        $pid = (int)($it["product_id"] ?? 0);
        $deliverNow = (float)($it["delivered_qty"] ?? 0);
        $cablePieces = $it["cable_pieces"] ?? []; // Array of lengths for cables

        if ($pid <= 0 || $deliverNow < 0) {
            json_error("Invalid delivered quantity");
        }

        if ($deliverNow == 0) {
            continue; // skip silently
        }

        if (!isset($itemsMap[$pid])) {
            json_error("Product does not belong to this procurement");
        }

        $itemData = $itemsMap[$pid];
        $ordered  = $itemData["ordered_qty"];
        $received = $itemData["received_qty"];
        $remaining = $ordered - $received;
        
        // 🔑 CABLE DETECTION: brand = 'CableCuts'
        $isCable = (strtolower(trim($itemData["brand"])) === 'cablecuts');

        if ($remaining <= 0) {
            json_error("Product '{$itemData['product_name']}' already fully received");
        }

        if ($deliverNow > $remaining) {
            json_error("Delivered quantity exceeds remaining quantity for '{$itemData['product_name']}'");
        }

        /* -------------------------------------------------
           CABLE HANDLING: Validate and insert pieces
        ------------------------------------------------- */
        if ($isCable) {
            if (!is_array($cablePieces) || empty($cablePieces)) {
                json_error("Cable product '{$itemData['product_name']}' requires piece breakdown. Please add cable pieces.");
            }

            // Validate pieces sum to delivered quantity
            $totalPiecesLength = 0;
            foreach ($cablePieces as $piece) {
                $length = (float)($piece["length"] ?? 0);
                if ($length <= 0) {
                    json_error("Invalid cable piece length for '{$itemData['product_name']}'");
                }
                $totalPiecesLength += $length;
            }

            // Allow small floating point difference (0.01m tolerance)
            if (abs($totalPiecesLength - $deliverNow) > 0.01) {
                json_error(
                    "Cable pieces total ({$totalPiecesLength}m) must equal delivered quantity ({$deliverNow}m) for '{$itemData['product_name']}'"
                );
            }

            // Insert each cable piece
            foreach ($cablePieces as $piece) {
                $length = (float)$piece["length"];
                $insertCablePiece->bind_param("id", $pid, $length);
                $insertCablePiece->execute();
            }
        }

        /* -------------------------------------------------
           Update procurement_items.received_qty
        ------------------------------------------------- */
        $updItem->bind_param("di", $deliverNow, $itemData["row_id"]);
        $updItem->execute();

        /* -------------------------------------------------
           Update product stock (quantity)
        ------------------------------------------------- */
        $updProduct->bind_param("di", $deliverNow, $pid);
        $updProduct->execute();

        // Update local map for final status computation
        $itemsMap[$pid]["received_qty"] += $deliverNow;
    }

    $updItem->close();
    $updProduct->close();
    $insertCablePiece->close();

    /* -------------------------------------------------
       Determine if procurement is fully received
    ------------------------------------------------- */
    $allReceived = true;
    foreach ($itemsMap as $row) {
        if ($row["received_qty"] < $row["ordered_qty"]) {
            $allReceived = false;
            break;
        }
    }

    if ($allReceived) {
        $stmt = $conn->prepare("
            UPDATE procurements
            SET status = 'delivered', delivered_date = NOW()
            WHERE id = ?
        ");
        $stmt->bind_param("i", $procurement_id);
        $stmt->execute();
        $stmt->close();
    }

    $conn->commit();
    echo json_encode([
        "success" => true,
        "message" => "Items received successfully"
    ]);

} catch (Exception $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}