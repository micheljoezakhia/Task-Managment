<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_ok($data = []) {
    echo json_encode(["success" => true] + $data);
    exit;
}

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "message" => $msg]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_error("Invalid request method.", 405);
}

$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) {
    json_error("Invalid JSON body");
}

$action = $data['action'] ?? '';
if ($action === '') {
    json_error("No action provided.");
}

try {

    /* ============================================================
       EDIT HEADER - Now handles inventory order creation
    ============================================================ */
    if ($action === "edit") {
        $id = (int)($data['id'] ?? 0);
        $newStatus = trim((string)($data['status'] ?? ''));

        if ($id <= 0 || $newStatus === '') {
            json_error("Missing required fields for edit.");
        }

        $customer_id  = isset($data['customer_id']) ? (int)$data['customer_id'] : null;
        $description  = $data['description'] ?? null;
        $total_amount = isset($data['total_amount']) ? (float)$data['total_amount'] : null;

        $conn->begin_transaction();

        try {
            // Get current status and user
            $stmt = $conn->prepare("SELECT status, created_by_user_id FROM Distributions WHERE id = ?");
            $stmt->bind_param("i", $id);
            $stmt->execute();
            $result = $stmt->get_result();
            $dist = $result->fetch_assoc();
            $stmt->close();

            if (!$dist) {
                throw new Exception("Distribution not found");
            }

            $oldStatus = $dist['status'];
            $user_id = (int)$dist['created_by_user_id'];

            // Update distribution header
            $stmt = $conn->prepare("
                UPDATE Distributions
                SET
                    customer_id = ?,
                    description = ?,
                    status = ?,
                    total_amount = ?
                WHERE id = ?
            ");

            $stmt->bind_param("issdi", $customer_id, $description, $newStatus, $total_amount, $id);

            if (!$stmt->execute()) {
                throw new Exception("Failed to update distribution.");
            }
            $stmt->close();

            /* -------------------------------------------------------
               STATUS CHANGE: pending → won
               CREATE INVENTORY ORDER
            ------------------------------------------------------- */
            if ($oldStatus === 'pending' && $newStatus === 'won') {
                // Check if inventory order already exists
                $checkStmt = $conn->prepare("SELECT id FROM inv_orders WHERE distribution_id = ? LIMIT 1");
                $checkStmt->bind_param("i", $id);
                $checkStmt->execute();
                $existingOrder = $checkStmt->get_result()->fetch_assoc();
                $checkStmt->close();

                if (!$existingOrder) {
                    // Create inventory order
                    $stmt = $conn->prepare("
                        INSERT INTO inv_orders
                        (order_date, user_id, project_id, order_type, distribution_id, aftersales_id, status)
                        VALUES (NOW(), ?, NULL, 'DISTRIBUTION', ?, NULL, 'Pending')
                    ");
                    $stmt->bind_param("ii", $user_id, $id);

                    if (!$stmt->execute()) {
                        throw new Exception("Failed to create inventory order");
                    }
                    $order_id = $stmt->insert_id;
                    $stmt->close();

                    // Get products from ProductDistributions
                    $stmt = $conn->prepare("
                        SELECT pd.product_id, pd.quantity
                        FROM ProductDistributions pd
                        WHERE pd.distribution_id = ?
                    ");
                    $stmt->bind_param("i", $id);
                    $stmt->execute();
                    $productsResult = $stmt->get_result();
                    $stmt->close();

                    // Insert into inv_order_items and reserve provisional
                    $stmtItem = $conn->prepare("
                        INSERT INTO inv_order_items
                        (order_id, product_id, quantity, status)
                        VALUES (?, ?, ?, 'REQUESTED')
                    ");

                    $stmtProv = $conn->prepare("
                        UPDATE Products
                        SET provisional = provisional - ?
                        WHERE id = ?
                    ");

                    while ($p = $productsResult->fetch_assoc()) {
                        $pid = (int)$p['product_id'];
                        $qty = (int)$p['quantity'];

                        // Insert order item
                        $stmtItem->bind_param("iii", $order_id, $pid, $qty);
                        if (!$stmtItem->execute()) {
                            throw new Exception("Failed inserting inv_order_items");
                        }

                        // Reserve provisional
                        $stmtProv->bind_param("ii", $qty, $pid);
                        if (!$stmtProv->execute()) {
                            throw new Exception("Failed updating provisional");
                        }
                    }

                    $stmtItem->close();
                    $stmtProv->close();
                }
            }

            $conn->commit();
            json_ok(["message" => "Distribution updated successfully."]);

        } catch (Throwable $e) {
            $conn->rollback();
            throw $e;
        }
    }

    /* ============================================================
       DELETE DISTRIBUTION (FK-SAFE, BLOCKS IF ISSUED)
    ============================================================ */
    if ($action === "delete") {
        $distributionId = (int)($data['id'] ?? 0);
        if ($distributionId <= 0) json_error("Missing distribution ID");

        $conn->begin_transaction();

        try {
            $st = $conn->prepare("SELECT id FROM inv_orders WHERE distribution_id=?");
            $st->bind_param("i", $distributionId);
            $st->execute();
            $rs = $st->get_result();

            $orderIds = [];
            while ($r = $rs->fetch_assoc()) {
                $orderIds[] = (int)$r['id'];
            }
            $st->close();

            foreach ($orderIds as $orderId) {
                $st = $conn->prepare("
                    SELECT COUNT(*) AS c
                    FROM inv_order_items
                    WHERE order_id=? AND issued_qty > 0
                ");
                $st->bind_param("i", $orderId);
                $st->execute();
                $row = $st->get_result()->fetch_assoc();
                $st->close();

                if ((int)$row['c'] > 0) {
                    throw new Exception(
                        "Cannot delete distribution: issued inventory exists (order $orderId)"
                    );
                }

                $rs = $conn->query("
                    SELECT product_id, quantity
                    FROM inv_order_items
                    WHERE order_id = $orderId
                ");

                while ($r = $rs->fetch_assoc()) {
                    $pid = (int)$r['product_id'];
                    $qty = (int)$r['quantity'];

                    if ($qty > 0) {
                        $u = $conn->prepare("
                            UPDATE Products
                            SET provisional = provisional + ?
                            WHERE id = ?
                        ");
                        $u->bind_param("ii", $qty, $pid);
                        $u->execute();
                        $u->close();
                    }
                }

                $delMov = $conn->prepare("
                    DELETE im
                    FROM inventory_movements im
                    JOIN inv_order_items ioi ON ioi.id = im.inv_order_item_id
                    WHERE ioi.order_id = ?
                ");
                $delMov->bind_param("i", $orderId);
                $delMov->execute();
                $delMov->close();

                $delItems = $conn->prepare("DELETE FROM inv_order_items WHERE order_id=?");
                $delItems->bind_param("i", $orderId);
                $delItems->execute();
                $delItems->close();

                $delOrder = $conn->prepare("DELETE FROM inv_orders WHERE id=?");
                $delOrder->bind_param("i", $orderId);
                $delOrder->execute();

                if ($delOrder->affected_rows !== 1) {
                    throw new Exception("Failed to delete inventory order $orderId");
                }
                $delOrder->close();
            }

            $stmt = $conn->prepare("DELETE FROM ProductDistributions WHERE distribution_id=?");
            $stmt->bind_param("i", $distributionId);
            $stmt->execute();
            $stmt->close();

            $stmt = $conn->prepare("DELETE FROM Distributions WHERE id=?");
            $stmt->bind_param("i", $distributionId);
            $stmt->execute();

            if ($stmt->affected_rows !== 1) {
                throw new Exception("Distribution delete failed (FK constraint?)");
            }
            $stmt->close();

            $conn->commit();
            json_ok(["message" => "Distribution deleted successfully."]);

        } catch (Throwable $e) {
            $conn->rollback();
            json_error($e->getMessage(), 500);
        }
    }

    /* ============================================================
       🆕 FORCE DELETE - Removes distribution as if it never existed
       Reverts ALL inventory changes (quantity, provisional, movements)
       ⚠️ Use with extreme caution!
    ============================================================ */
    if ($action === "force_delete") {
        $distributionId = (int)($data['id'] ?? 0);
        if ($distributionId <= 0) json_error("Missing distribution ID");

        $conn->begin_transaction();

        try {
            $st = $conn->prepare("SELECT id FROM inv_orders WHERE distribution_id=?");
            $st->bind_param("i", $distributionId);
            $st->execute();
            $rs = $st->get_result();

            $orderIds = [];
            while ($r = $rs->fetch_assoc()) {
                $orderIds[] = (int)$r['id'];
            }
            $st->close();

            foreach ($orderIds as $orderId) {

                /* ==========================================
                   STEP 1: Revert issued quantities to stock
                ========================================== */
                $st = $conn->prepare("
                    SELECT product_id, issued_qty
                    FROM inv_order_items
                    WHERE order_id = ? AND issued_qty > 0
                ");
                $st->bind_param("i", $orderId);
                $st->execute();
                $issuedItems = $st->get_result();
                
                while ($item = $issuedItems->fetch_assoc()) {
                    $pid = (int)$item['product_id'];
                    $issuedQty = (int)$item['issued_qty'];
                    
                    if ($issuedQty > 0) {
                        $u = $conn->prepare("
                            UPDATE Products
                            SET quantity = quantity + ?
                            WHERE id = ?
                        ");
                        $u->bind_param("ii", $issuedQty, $pid);
                        $u->execute();
                        $u->close();
                    }
                }
                $st->close();

                /* ==========================================
                   STEP 2: Revert provisional reservations
                ========================================== */
                $st = $conn->prepare("
                    SELECT product_id, quantity, issued_qty
                    FROM inv_order_items
                    WHERE order_id = ?
                ");
                $st->bind_param("i", $orderId);
                $st->execute();
                $allItems = $st->get_result();

                while ($item = $allItems->fetch_assoc()) {
                    $pid = (int)$item['product_id'];
                    $qty = (int)$item['quantity'];
                    $issued = (int)$item['issued_qty'];
                    $remaining = max($qty - $issued, 0);

                    if ($remaining > 0) {
                        $u = $conn->prepare("
                            UPDATE Products
                            SET provisional = provisional + ?
                            WHERE id = ?
                        ");
                        $u->bind_param("ii", $remaining, $pid);
                        $u->execute();
                        $u->close();
                    }
                }
                $st->close();

                /* ==========================================
                   STEP 3: Delete cable allocations
                ========================================== */
                $delCableAlloc = $conn->prepare("
                    DELETE ca
                    FROM OrderItemCableAllocations ca
                    JOIN inv_order_items ioi ON ioi.id = ca.order_item_id
                    WHERE ioi.order_id = ?
                ");
                $delCableAlloc->bind_param("i", $orderId);
                $delCableAlloc->execute();
                $delCableAlloc->close();

                /* ==========================================
                   STEP 4: Delete inventory movements
                ========================================== */
                $delMov = $conn->prepare("
                    DELETE im
                    FROM inventory_movements im
                    JOIN inv_order_items ioi ON ioi.id = im.inv_order_item_id
                    WHERE ioi.order_id = ?
                ");
                $delMov->bind_param("i", $orderId);
                $delMov->execute();
                $delMov->close();

                /* ==========================================
                   STEP 5: Delete order items
                ========================================== */
                $delItems = $conn->prepare("DELETE FROM inv_order_items WHERE order_id=?");
                $delItems->bind_param("i", $orderId);
                $delItems->execute();
                $delItems->close();

                /* ==========================================
                   STEP 6: Delete order header
                ========================================== */
                $delOrder = $conn->prepare("DELETE FROM inv_orders WHERE id=?");
                $delOrder->bind_param("i", $orderId);
                $delOrder->execute();

                if ($delOrder->affected_rows !== 1) {
                    throw new Exception("Failed to delete inventory order $orderId");
                }
                $delOrder->close();
            }

            $stmt = $conn->prepare("DELETE FROM ProductDistributions WHERE distribution_id=?");
            $stmt->bind_param("i", $distributionId);
            $stmt->execute();
            $stmt->close();

            $stmt = $conn->prepare("DELETE FROM Distributions WHERE id=?");
            $stmt->bind_param("i", $distributionId);
            $stmt->execute();

            if ($stmt->affected_rows !== 1) {
                throw new Exception("Distribution delete failed (FK constraint?)");
            }
            $stmt->close();

            $conn->commit();
            json_ok([
                "message" => "Distribution force deleted successfully. All inventory changes have been reverted.",
                "reverted" => true
            ]);

        } catch (Throwable $e) {
            $conn->rollback();
            json_error($e->getMessage(), 500);
        }
    }

    /* ============================================================
       UPDATE PRODUCTS (keeps Distribution + inv_order_items in sync)
    ============================================================ */
    if ($action === "update_products") {
        $distributionId = (int)($data['id'] ?? 0);
        $products = $data['products'] ?? null;

        if ($distributionId <= 0) json_error("Invalid distribution id");
        if (!is_array($products) || count($products) === 0) json_error("products must be a non-empty array");

        $incoming = [];
        foreach ($products as $p) {
            $pid = (int)($p['product_id'] ?? 0);
            $qty = (int)($p['quantity'] ?? 0);
            if ($pid <= 0 || $qty <= 0) json_error("Each product must have product_id and quantity > 0");
            $incoming[$pid] = ($incoming[$pid] ?? 0) + $qty;
        }

        $conn->begin_transaction();

        try {
            $st = $conn->prepare("SELECT id FROM inv_orders WHERE distribution_id=? LIMIT 1");
            $st->bind_param("i", $distributionId);
            $st->execute();
            $order = $st->get_result()->fetch_assoc();
            $st->close();

            $delPD = $conn->prepare("DELETE FROM ProductDistributions WHERE distribution_id=?");
            $delPD->bind_param("i", $distributionId);
            $delPD->execute();
            $delPD->close();

            $insPD = $conn->prepare("
                INSERT INTO ProductDistributions (distribution_id, product_id, quantity)
                VALUES (?, ?, ?)
            ");
            foreach ($incoming as $pid => $qty) {
                $insPD->bind_param("iii", $distributionId, $pid, $qty);
                $insPD->execute();
            }
            $insPD->close();

            if ($order) {
                $orderId = (int)$order['id'];

                $st = $conn->prepare("
                    SELECT id, product_id, quantity, issued_qty, returned_qty, status
                    FROM inv_order_items
                    WHERE order_id=?
                    FOR UPDATE
                ");
                $st->bind_param("i", $orderId);
                $st->execute();
                $rs = $st->get_result();

                $current = [];
                while ($row = $rs->fetch_assoc()) {
                    $pid = (int)$row['product_id'];
                    $current[$pid] = $row;
                }
                $st->close();

                $newQtyByPid = $incoming;
                $allPids = array_unique(array_merge(array_keys($current), array_keys($newQtyByPid)));

                foreach ($allPids as $pid) {
                    $oldRow = $current[$pid] ?? null;

                    $oldQty    = $oldRow ? (int)$oldRow['quantity'] : 0;
                    $oldIssued = $oldRow ? (int)$oldRow['issued_qty'] : 0;
                    $oldRemain = max($oldQty - $oldIssued, 0);

                    $newQty = (int)($newQtyByPid[$pid] ?? 0);
                    $newRemain = max($newQty - $oldIssued, 0);

                    $deltaRemain = $newRemain - $oldRemain;

                    if ($deltaRemain !== 0) {
                        $stmt = $conn->prepare("UPDATE Products SET provisional = provisional - ? WHERE id=?");
                        $stmt->bind_param("ii", $deltaRemain, $pid);
                        $stmt->execute();
                        $stmt->close();
                    }
                }

                foreach ($current as $pid => $row) {
                    $newQty = (int)($newQtyByPid[$pid] ?? 0);
                    $itemId = (int)$row['id'];
                    $issued = (int)$row['issued_qty'];

                    if ($newQty <= 0) {
                        if ($issued > 0) {
                            $status = ($issued >= $issued) ? "ISSUED" : ($row['status'] ?? "REQUESTED");
                            $u = $conn->prepare("UPDATE inv_order_items SET quantity=?, status=? WHERE id=?");
                            $u->bind_param("isi", $issued, $status, $itemId);
                            $u->execute();
                            $u->close();
                        } else {
                            $d = $conn->prepare("DELETE FROM inv_order_items WHERE id=?");
                            $d->bind_param("i", $itemId);
                            $d->execute();
                            $d->close();
                        }
                    } else {
                        $finalQty = max($newQty, $issued);
                        $status = ($issued >= $finalQty) ? "ISSUED" : ($row['status'] ?? "REQUESTED");
                        $u = $conn->prepare("UPDATE inv_order_items SET quantity=?, status=? WHERE id=?");
                        $u->bind_param("isi", $finalQty, $status, $itemId);
                        $u->execute();
                        $u->close();
                    }
                }

                $insOI = $conn->prepare("
                    INSERT INTO inv_order_items (order_id, product_id, quantity, status)
                    VALUES (?, ?, ?, 'REQUESTED')
                ");
                foreach ($newQtyByPid as $pid => $qty) {
                    if (!isset($current[$pid])) {
                        $insOI->bind_param("iii", $orderId, $pid, $qty);
                        $insOI->execute();
                    }
                }
                $insOI->close();
            }

            $conn->commit();
            json_ok(["message" => "Products updated successfully."]);
        } catch (Throwable $e) {
            $conn->rollback();
            json_error($e->getMessage(), 500);
        }
    }

    json_error("Invalid action.");

} catch (Throwable $e) {
    json_error("Error: " . $e->getMessage(), 500);
}