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

try {
    $order_id = (int)($data['order_id'] ?? 0);
    $new_status = trim((string)($data['status'] ?? ''));

    if ($order_id <= 0) {
        json_error("Missing order_id");
    }

    if ($new_status === '') {
        json_error("Missing status");
    }

    $conn->begin_transaction();

    try {
        // Update inventory order status
        $stmt = $conn->prepare("
            UPDATE inv_orders 
            SET status = ? 
            WHERE id = ?
        ");
        $stmt->bind_param("si", $new_status, $order_id);
        
        if (!$stmt->execute()) {
            throw new Exception("Failed to update inventory order status");
        }
        $stmt->close();

        // If order is won and it's a DISTRIBUTION order, update distribution status to 'delivered'
        if ($new_status === 'won') {
            $stmt = $conn->prepare("
                SELECT order_type, distribution_id 
                FROM inv_orders 
                WHERE id = ?
            ");
            $stmt->bind_param("i", $order_id);
            $stmt->execute();
            $result = $stmt->get_result();
            $order = $result->fetch_assoc();
            $stmt->close();

            if ($order && $order['order_type'] === 'DISTRIBUTION' && $order['distribution_id']) {
                $distribution_id = (int)$order['distribution_id'];
                
                // Update distribution status to 'delivered'
                $stmt = $conn->prepare("
                    UPDATE Distributions 
                    SET status = 'delivered' 
                    WHERE id = ?
                ");
                $stmt->bind_param("i", $distribution_id);
                
                if (!$stmt->execute()) {
                    throw new Exception("Failed to update distribution status");
                }
                $stmt->close();
            }
        }

        $conn->commit();
        json_ok([
            "message" => "Order status updated successfully",
            "order_id" => $order_id,
            "status" => $new_status
        ]);

    } catch (Throwable $e) {
        $conn->rollback();
        throw $e;
    }

} catch (Throwable $e) {
    json_error("Error: " . $e->getMessage(), 500);
}