<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

try {
    $customer_id = isset($_GET['customer_id']) && $_GET['customer_id'] !== "" ? intval($_GET['customer_id']) : null;
    $status = isset($_GET['status']) && $_GET['status'] !== "" ? $_GET['status'] : null;

    $sql = "
        SELECT 
            a.id AS aftersales_id,
            a.customer_id,
            c.name AS customer_name,
            a.project_id,
            p.name AS project_name,
            a.description AS aftersales_description,
            a.start_date AS aftersales_start,
            a.end_date AS aftersales_end,
            a.status AS aftersales_status,
            a.updated_at AS aftersales_updated_at,
            ast.task_id,
            ast.status_changed_at,        -- ✅ include the new timestamp
            t.name AS template_name,
            t.id AS template_id,
            u.id AS assigned_to_user_id,
            u.username AS assigned_to_username,
            ts.start_date AS task_start,
            ts.due_date AS task_end,
            ts.status AS task_status
        FROM AfterSales a
        LEFT JOIN Customers c ON a.customer_id = c.id
        LEFT JOIN NewProjects p ON a.project_id = p.id
        LEFT JOIN AfterSalesTasks ast ON a.id = ast.aftersales_id
        LEFT JOIN Tasks ts ON ast.task_id = ts.id
        LEFT JOIN TaskTemplates t ON ts.template_id = t.id
        LEFT JOIN Users u ON ts.assigned_to_user_id = u.id
        WHERE 1=1
    ";

    if ($customer_id) {
        $sql .= " AND a.customer_id = $customer_id";
    }
    if ($status) {
        $status_safe = $conn->real_escape_string($status);
        $sql .= " AND (a.status = '$status_safe' OR ts.status = '$status_safe')";
    }

    $sql .= " ORDER BY a.id DESC, ts.id ASC";

    $result = $conn->query($sql);
    if (!$result) {
        throw new Exception("Database query failed: " . $conn->error);
    }

    $aftersales = [];

    while ($row = $result->fetch_assoc()) {
        $id = $row['aftersales_id'];

        if (!isset($aftersales[$id])) {
            $aftersales[$id] = [
                'aftersales_id' => $id,
                'customer_id' => $row['customer_id'],
                'customer_name' => $row['customer_name'],
                'project_id' => $row['project_id'],
                'project_name' => $row['project_name'],
                'description' => $row['aftersales_description'],
                'start_date' => $row['aftersales_start'],
                'end_date' => $row['aftersales_end'],
                'status' => $row['aftersales_status'],
                'updated_at' => $row['aftersales_updated_at'],
                'tasks' => []
            ];
        }

        if ($row['task_id']) {
            $aftersales[$id]['tasks'][] = [
                'task_id' => $row['task_id'],
                'template_id' => $row['template_id'],
                'template_name' => $row['template_name'],
                'assigned_to_user_id' => $row['assigned_to_user_id'],
                'assigned_to_username' => $row['assigned_to_username'],
                'start_date' => $row['task_start'],
                'end_date' => $row['task_end'],
                'status' => $row['task_status'],
                'status_changed_at' => $row['status_changed_at']   // ✅ added here for frontend
            ];
        }
    }

    echo json_encode(['aftersales' => array_values($aftersales)]);

} catch (Exception $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
?>
