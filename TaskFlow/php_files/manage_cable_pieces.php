<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["success" => false, "error" => $msg]);
    exit;
}

function json_ok($data = []) {
    echo json_encode(["success" => true] + $data);
    exit;
}

/**
 * Recalculate Products.quantity based on IN_STOCK cable pieces
 */

function recalculateProductStock(mysqli $conn, int $productId): array {

    // Physical stock
    $stQty = $conn->prepare("
        SELECT COALESCE(SUM(length_m), 0) AS total
        FROM CablePieces
        WHERE product_id = ? AND status = 'IN_STOCK'
    ");
    $stQty->bind_param("i", $productId);
    $stQty->execute();
    $rowQty = $stQty->get_result()->fetch_assoc();
    $stQty->close();

    $realQty = (float)$rowQty['total'];

    // Provisional follows quantity for physical-only operations
    $stUpd = $conn->prepare("
        UPDATE Products
        SET quantity = ?, provisional = ?
        WHERE id = ?
    ");
    $stUpd->bind_param("ddi", $realQty, $realQty, $productId);
    $stUpd->execute();
    $stUpd->close();

    return [
        'quantity'    => $realQty,
        'provisional' => $realQty,
    ];
}

// Parse payload
$payload = json_decode(file_get_contents('php://input'), true);
if (!is_array($payload)) json_error("Invalid JSON payload");

$action = $payload['action'] ?? '';
$productId = (int)($payload['product_id'] ?? 0);

if ($productId <= 0) json_error("product_id is required");

// Verify it's a cable product
$stCheck = $conn->prepare("
    SELECT id, brand 
    FROM Products 
    WHERE id = ? AND brand IN ('Cables', 'CableCuts')
");
$stCheck->bind_param("i", $productId);
$stCheck->execute();
$product = $stCheck->get_result()->fetch_assoc();
$stCheck->close();

if (!$product) {
    json_error("Cable product not found", 404);
}

$currentBrand = $product['brand'];


$conn->begin_transaction();

try {
    switch ($action) {
        
        /* ============================================
           ADD PIECE
        ============================================ */
        case 'add_piece':
            $lengthM = (float)($payload['length_m'] ?? 0);
            
            if ($lengthM <= 0) {
                throw new Exception("length_m must be > 0");
            }
            
            // Insert new piece
            $st = $conn->prepare("
                INSERT INTO CablePieces (product_id, length_m, status)
                VALUES (?, ?, 'IN_STOCK')
            ");
            $st->bind_param("id", $productId, $lengthM);
            $st->execute();
            $pieceId = $st->insert_id;
            $st->close();
            // 🔑 TRANSITION: First cut → convert brand
            if ($currentBrand === 'Cables') {
                $stFlip = $conn->prepare("
                    UPDATE Products
                    SET brand = 'CableCuts'
                    WHERE id = ?
                ");
                $stFlip->bind_param("i", $productId);
                $stFlip->execute();
                $stFlip->close();
            }

            // Recalculate product quantity
            $stock = recalculateProductStock($conn, $productId);
            
            $conn->commit();
json_ok([
  "message" => "Product reconciled",
  "new_quantity" => (float)$stock["quantity"],
  "new_provisional" => (float)$stock["provisional"],
]);

            break;
        
        /* ============================================
           UPDATE PIECE LENGTH
        ============================================ */
        case 'update_piece':
            $pieceId = (int)($payload['piece_id'] ?? 0);
            $lengthM = (float)($payload['length_m'] ?? 0);
            
            if ($pieceId <= 0) throw new Exception("piece_id is required");
            if ($lengthM < 0) throw new Exception("length_m must be >= 0");
            
            // Lock and verify piece
            $st = $conn->prepare("
                SELECT id, status, reserved_order_item_id
                FROM CablePieces
                WHERE id = ? AND product_id = ?
                FOR UPDATE
            ");
            $st->bind_param("ii", $pieceId, $productId);
            $st->execute();
            $piece = $st->get_result()->fetch_assoc();
            $st->close();
            
            if (!$piece) {
                throw new Exception("Piece not found");
            }
            
            // Can only edit IN_STOCK pieces
            if ($piece['status'] !== 'IN_STOCK') {
                throw new Exception("Can only edit IN_STOCK pieces");
            }
            
            // Update piece length
            $stUpdate = $conn->prepare("
                UPDATE CablePieces
                SET length_m = ?
                WHERE id = ?
            ");
            $stUpdate->bind_param("di", $lengthM, $pieceId);
            $stUpdate->execute();
            $stUpdate->close();
            
            // Recalculate product quantity
            $stock = recalculateProductStock($conn, $productId);
            
            $conn->commit();
json_ok([
  "message" => "Product reconciled",
  "new_quantity" => (float)$stock["quantity"],
  "new_provisional" => (float)$stock["provisional"],
]);

            break;
        
        /* ============================================
           DELETE PIECE
        ============================================ */
        case 'delete_piece':
            $pieceId = (int)($payload['piece_id'] ?? 0);
            
            if ($pieceId <= 0) throw new Exception("piece_id is required");
            
            // Lock and verify piece
            $st = $conn->prepare("
                SELECT id, status, reserved_order_item_id
                FROM CablePieces
                WHERE id = ? AND product_id = ?
                FOR UPDATE
            ");
            $st->bind_param("ii", $pieceId, $productId);
            $st->execute();
            $piece = $st->get_result()->fetch_assoc();
            $st->close();
            
            if (!$piece) {
                throw new Exception("Piece not found");
            }
            
            // Can only delete IN_STOCK pieces
            if ($piece['status'] !== 'IN_STOCK') {
                throw new Exception("Can only delete IN_STOCK pieces (not allocated to orders)");
            }
            
            // Check if piece is in any allocations
            $stCheck = $conn->prepare("
                SELECT COUNT(*) as count
                FROM OrderItemCableAllocations
                WHERE cable_piece_id = ?
            ");
            $stCheck->bind_param("i", $pieceId);
            $stCheck->execute();
            $checkResult = $stCheck->get_result()->fetch_assoc();
            $stCheck->close();
            
            if ($checkResult['count'] > 0) {
                throw new Exception("Cannot delete piece that is allocated to orders");
            }
            
            // Delete piece
            $stDelete = $conn->prepare("DELETE FROM CablePieces WHERE id = ?");
            $stDelete->bind_param("i", $pieceId);
            $stDelete->execute();
            $stDelete->close();
            
            // Recalculate product quantity
            $stock = recalculateProductStock($conn, $productId);
            
            $conn->commit();
json_ok([
  "message" => "Product reconciled",
  "new_quantity" => (float)$stock["quantity"],
  "new_provisional" => (float)$stock["provisional"],
]);

            break;
        
        /* ============================================
           RECONCILE (Recalculate quantity from pieces)
        ============================================ */
        case 'reconcile':
            $stock = recalculateProductStock($conn, $productId);
            
            $conn->commit();
json_ok([
  "message" => "Product reconciled",
  "new_quantity" => (float)$stock["quantity"],
  "new_provisional" => (float)$stock["provisional"],
]);

            break;
        
        default:
            throw new Exception("Invalid action. Must be: add_piece, update_piece, delete_piece, or reconcile");
    }

} catch (Throwable $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
}
?>