<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function fail($m, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "message" => $m]);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) fail("Invalid JSON input");

$customer_id    = (int)($input['customer_id'] ?? 0);
$order_date     = $input['order_date'] ?? null;
$user_id        = (int)($input['created_by_user_id'] ?? 0);
$products       = $input['products'] ?? [];
$attachmentPath = $input['attachment_path'] ?? null;
$description    = $input['description'] ?? null;
$total_amount   = $input['total_amount'] ?? null;

// ✅ NEW: Accept status from frontend (defaults to 'pending')
$status         = trim($input['status'] ?? 'pending');

// Validate status
$validStatuses = ['pending', 'won', 'delivered', 'cancelled'];
if (!in_array($status, $validStatuses)) {
    fail("Invalid status. Must be one of: " . implode(', ', $validStatuses));
}

// Basic validation
if ($customer_id <= 0) fail("Missing customer_id");
if (!$order_date) fail("Missing order_date");
if ($user_id <= 0) fail("Missing created_by_user_id");
if (!is_array($products) || count($products) === 0) fail("Missing products");

$conn->begin_transaction();

try {

    /* ---------------------------
       1) Create Distribution with specified status
    ---------------------------- */
    $stmt = $conn->prepare("
        INSERT INTO Distributions
        (customer_id, description, order_date, status, accounting_status, attachment_path, created_by_user_id, total_amount)
        VALUES (?, ?, ?, ?, 'pending', ?, ?, ?)
    ");

    $total_amount_val = is_numeric($total_amount) ? (float)$total_amount : 0.0;

    $stmt->bind_param(
        "issssid",
        $customer_id,
        $description,
        $order_date,
        $status,
        $attachmentPath,
        $user_id,
        $total_amount_val
    );

    if (!$stmt->execute()) throw new Exception("Failed to create distribution");
    $distribution_id = $stmt->insert_id;
    $stmt->close();

    /* ---------------------------
       2) Insert Products into ProductDistributions
    ---------------------------- */
    $stmtPD = $conn->prepare("
        INSERT INTO ProductDistributions
        (distribution_id, product_id, quantity)
        VALUES (?, ?, ?)
    ");

    foreach ($products as $p) {
        if (!is_array($p)) throw new Exception("Invalid product entry");

        $pid = (int)($p['product_id'] ?? 0);
        $qty = (int)($p['quantity'] ?? 0);

        if ($pid <= 0 || $qty <= 0) throw new Exception("Invalid product_id or quantity");

        $stmtPD->bind_param("iii", $distribution_id, $pid, $qty);
        if (!$stmtPD->execute()) throw new Exception("Failed inserting ProductDistributions");
    }

    $stmtPD->close();

    /* ========================================
       ✅ NEW: If status is 'won', create inventory order immediately
    ======================================== */
    $order_id = null;
    
    if ($status === 'won') {
        /* ---------------------------
           3) Create Inventory Order
        ---------------------------- */
        $stmt = $conn->prepare("
            INSERT INTO inv_orders
            (order_date, user_id, project_id, order_type, distribution_id, aftersales_id, status)
            VALUES (NOW(), ?, NULL, 'DISTRIBUTION', ?, NULL, 'Pending')
        ");
        $stmt->bind_param("ii", $user_id, $distribution_id);

        if (!$stmt->execute()) throw new Exception("Failed to create inventory order");
        $order_id = $stmt->insert_id;
        $stmt->close();

        /* ---------------------------
           4) Create inv_order_items and reserve provisional
        ---------------------------- */
        $stmtItem = $conn->prepare("
            INSERT INTO inv_order_items
            (order_id, product_id, quantity, notes, status)
            VALUES (?, ?, ?, ?, 'REQUESTED')
        ");

        $stmtProv = $conn->prepare("
            UPDATE Products
            SET provisional = provisional - ?
            WHERE id = ?
        ");

        foreach ($products as $p) {
            $pid = (int)($p['product_id'] ?? 0);
            $qty = (int)($p['quantity'] ?? 0);
            $notes = trim((string)($p['notes'] ?? ''));
            
            if (strlen($notes) > 500) $notes = substr($notes, 0, 500);

            // Insert order item
            $stmtItem->bind_param("iiis", $order_id, $pid, $qty, $notes);
            if (!$stmtItem->execute()) throw new Exception("Failed inserting inv_order_items");

            // Reserve provisional
            $stmtProv->bind_param("ii", $qty, $pid);
            if (!$stmtProv->execute()) throw new Exception("Failed updating provisional");
        }

        $stmtItem->close();
        $stmtProv->close();
    }

    $conn->commit();

    $responseMessage = $status === 'won'
        ? "Distribution created as 'won' and inventory order created successfully."
        : "Distribution created as '{$status}'. Inventory order will be created when status changes to 'won'.";

    echo json_encode([
        "success" => true,
        "distribution_id" => $distribution_id,
        "order_id" => $order_id,
        "status" => $status,
        "message" => $responseMessage
    ]);

} catch (Throwable $e) {
    $conn->rollback();
    fail($e->getMessage());
}