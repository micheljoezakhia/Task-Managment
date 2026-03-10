<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "error" => $msg]);
    exit;
}

$conn->begin_transaction();

try {
    $input = json_decode(file_get_contents("php://input"), true) ?? [];
    $procurement_id = (int)($input["procurement_id"] ?? 0);

    if ($procurement_id <= 0) {
        json_error("Missing procurement_id");
    }

    /* -------------------------------------------------
       Lock procurement
    ------------------------------------------------- */
    $lock = $conn->prepare("
        SELECT status
        FROM procurements
        WHERE id = ?
        FOR UPDATE
    ");
    $lock->bind_param("i", $procurement_id);
    $lock->execute();
    $proc = $lock->get_result()->fetch_assoc();
    $lock->close();

    if (!$proc) json_error("Procurement not found", 404);
    if ($proc["status"] !== "pending") {
        json_error("Only pending procurements can be finished", 409);
    }

    /* -------------------------------------------------
       Fetch items
    ------------------------------------------------- */
    $stmt = $conn->prepare("
        SELECT product_id, ordered_qty, received_qty
        FROM procurement_items
        WHERE procurement_id = ?
        FOR UPDATE
    ");
    $stmt->bind_param("i", $procurement_id);
    $stmt->execute();
    $res = $stmt->get_result();

    if ($res->num_rows === 0) {
        json_error("No items found for procurement");
    }

    $updateProv = $conn->prepare("
        UPDATE Products
        SET provisional = provisional - ?
        WHERE id = ?
    ");

    while ($row = $res->fetch_assoc()) {
        $remaining = (int)$row["ordered_qty"] - (int)$row["received_qty"];
        if ($remaining > 0) {
            $updateProv->bind_param("ii", $remaining, $row["product_id"]);
            $updateProv->execute();
        }
    }

    $stmt->close();
    $updateProv->close();

    /* -------------------------------------------------
       Close procurement
    ------------------------------------------------- */
    $upd = $conn->prepare("
        UPDATE procurements
        SET status = 'delivered', delivered_date = NOW()
        WHERE id = ?
    ");
    $upd->bind_param("i", $procurement_id);
    $upd->execute();
    $upd->close();

    $conn->commit();
    echo json_encode(["success" => true, "message" => "Procurement finished successfully"]);

} catch (Exception $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}
