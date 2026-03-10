<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

$data = json_decode(file_get_contents('php://input'), true);

$aftersales_id = $data['aftersales_id'] ?? null;
$task_id = $data['task_id'] ?? null;

if (!$aftersales_id) {
    echo json_encode(['success' => false, 'error' => 'AfterSales ID is required.']);
    exit();
}

try {
    $conn->autocommit(FALSE); // start transaction

    if ($task_id) {
        // Delete only a specific task completely
        
        // First, remove the link in AfterSalesTasks
        $stmt1 = $conn->prepare("DELETE FROM AfterSalesTasks WHERE aftersales_id = ? AND task_id = ?");
        $stmt1->bind_param("ii", $aftersales_id, $task_id);
        if (!$stmt1->execute()) throw new Exception($stmt1->error);
        $stmt1->close();
        
        // Then, delete the task itself
        $stmt2 = $conn->prepare("DELETE FROM Tasks WHERE id = ?");
        $stmt2->bind_param("i", $task_id);
        if (!$stmt2->execute()) throw new Exception($stmt2->error);
        $stmt2->close();
        
        $conn->commit();
        echo json_encode(['success' => true, 'message' => 'Task deleted successfully.']);
        
    } else {
        // Delete entire AfterSales case
        
        // ✅ STEP 1: Get all inventory orders linked to this AfterSales
        $stmtOrders = $conn->prepare("SELECT id FROM inv_orders WHERE aftersales_id = ?");
        $stmtOrders->bind_param("i", $aftersales_id);
        $stmtOrders->execute();
        $resultOrders = $stmtOrders->get_result();
        $order_ids = [];
        while ($row = $resultOrders->fetch_assoc()) {
            $order_ids[] = $row['id'];
        }
        $stmtOrders->close();
        
        // ✅ STEP 2: Get all order item IDs for these orders
        $order_item_ids = [];
        if (!empty($order_ids)) {
            $in = implode(',', array_fill(0, count($order_ids), '?'));
            $types = str_repeat('i', count($order_ids));
            
            $stmtItems = $conn->prepare("SELECT id FROM inv_order_items WHERE order_id IN ($in)");
            $stmtItems->bind_param($types, ...$order_ids);
            $stmtItems->execute();
            $resultItems = $stmtItems->get_result();
            while ($row = $resultItems->fetch_assoc()) {
                $order_item_ids[] = $row['id'];
            }
            $stmtItems->close();
        }
        
        // ✅ STEP 3: Delete all inventory_movements for these order items
        if (!empty($order_item_ids)) {
            $in = implode(',', array_fill(0, count($order_item_ids), '?'));
            $types = str_repeat('i', count($order_item_ids));
            
            $stmtDeleteMovements = $conn->prepare("DELETE FROM inventory_movements WHERE inv_order_item_id IN ($in)");
            $stmtDeleteMovements->bind_param($types, ...$order_item_ids);
            if (!$stmtDeleteMovements->execute()) throw new Exception($stmtDeleteMovements->error);
            $stmtDeleteMovements->close();
        }
        
        // ✅ STEP 4: Delete all order items
        if (!empty($order_ids)) {
            $in = implode(',', array_fill(0, count($order_ids), '?'));
            $types = str_repeat('i', count($order_ids));
            
            $stmtDeleteItems = $conn->prepare("DELETE FROM inv_order_items WHERE order_id IN ($in)");
            $stmtDeleteItems->bind_param($types, ...$order_ids);
            if (!$stmtDeleteItems->execute()) throw new Exception($stmtDeleteItems->error);
            $stmtDeleteItems->close();
        }
        
        // ✅ STEP 5: Delete all inventory orders
        if (!empty($order_ids)) {
            $in = implode(',', array_fill(0, count($order_ids), '?'));
            $types = str_repeat('i', count($order_ids));
            
            $stmtDeleteOrders = $conn->prepare("DELETE FROM inv_orders WHERE id IN ($in)");
            $stmtDeleteOrders->bind_param($types, ...$order_ids);
            if (!$stmtDeleteOrders->execute()) throw new Exception($stmtDeleteOrders->error);
            $stmtDeleteOrders->close();
        }
        
        // ✅ STEP 6: Get all tasks linked to this AfterSales
        $stmtTasks = $conn->prepare("SELECT task_id FROM AfterSalesTasks WHERE aftersales_id = ?");
        $stmtTasks->bind_param("i", $aftersales_id);
        $stmtTasks->execute();
        $result = $stmtTasks->get_result();
        $task_ids = [];
        while ($row = $result->fetch_assoc()) {
            $task_ids[] = $row['task_id'];
        }
        $stmtTasks->close();
        
        // ✅ STEP 7: Delete all links in AfterSalesTasks
        $stmtLinks = $conn->prepare("DELETE FROM AfterSalesTasks WHERE aftersales_id = ?");
        $stmtLinks->bind_param("i", $aftersales_id);
        if (!$stmtLinks->execute()) throw new Exception($stmtLinks->error);
        $stmtLinks->close();
        
        // ✅ STEP 8: Delete all tasks themselves
        if (!empty($task_ids)) {
            $in = implode(',', array_fill(0, count($task_ids), '?'));
            $types = str_repeat('i', count($task_ids));
            
            $stmtDeleteTasks = $conn->prepare("DELETE FROM Tasks WHERE id IN ($in)");
            $stmtDeleteTasks->bind_param($types, ...$task_ids);
            if (!$stmtDeleteTasks->execute()) throw new Exception($stmtDeleteTasks->error);
            $stmtDeleteTasks->close();
        }
        
        // ✅ STEP 9: Finally, delete the AfterSales record
        $stmtAfterSales = $conn->prepare("DELETE FROM AfterSales WHERE id = ?");
        $stmtAfterSales->bind_param("i", $aftersales_id);
        if (!$stmtAfterSales->execute()) throw new Exception($stmtAfterSales->error);
        $stmtAfterSales->close();
        
        $conn->commit();
        echo json_encode(['success' => true, 'message' => 'AfterSales case and all related data deleted successfully.']);
    }
} catch (Exception $e) {
    $conn->rollback();
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>