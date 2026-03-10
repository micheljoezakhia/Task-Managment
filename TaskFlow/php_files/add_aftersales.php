<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

$data = json_decode(file_get_contents('php://input'), true);

$customer_id = $data['customer_id'] ?? null;
$project_id = $data['project_id'] ?? null;
$tasks = $data['tasks'] ?? [];
$created_by_user_id = $data['created_by_user_id'] ?? null;
$description = $data['description'] ?? '';

// AfterSales-level dates
$start_date = $data['start_date'] ?? null;
$end_date   = $data['end_date'] ?? null;

try {
    if (!$customer_id) throw new Exception("Customer is required.");
    if (empty($tasks) || !is_array($tasks)) throw new Exception("At least one task is required.");

    $conn->autocommit(FALSE);

    // Get After Sales project if project_id is empty
    if (empty($project_id)) {
        $res = $conn->query("SELECT id FROM NewProjects WHERE name = 'After Sales' LIMIT 1");
        $row = $res->fetch_assoc();
        if ($row) {
            $project_id = $row['id'];
        } else {
            throw new Exception("After Sales project not found.");
        }
    }

    // If not provided, derive start/end from tasks
    if (empty($start_date) || empty($end_date)) {
        $minStart = null;
        $maxEnd = null;

        foreach ($tasks as $t) {
            $ts = $t['start_date'] ?? null;
            $te = $t['end_date'] ?? null;

            if ($ts && (!$minStart || $ts < $minStart)) $minStart = $ts;
            if ($te && (!$maxEnd || $te > $maxEnd)) $maxEnd = $te;
        }

        if (empty($start_date)) $start_date = $minStart;
        if (empty($end_date))   $end_date   = $maxEnd;
    }

    // Step 1️⃣: Insert AfterSales (includes dates)
    $stmt_as = $conn->prepare("
        INSERT INTO AfterSales
        (customer_id, project_id, description, start_date, end_date)
        VALUES (?, ?, ?, ?, ?)
    ");
    $stmt_as->bind_param(
        "iisss",
        $customer_id,
        $project_id,
        $description,
        $start_date,
        $end_date
    );
    $stmt_as->execute();
    $aftersales_id = $stmt_as->insert_id;

    // Step 2️⃣: Insert multiple tasks
    $stmt_task = $conn->prepare("
        INSERT INTO Tasks
        (template_id, project_id, description, status, start_date, due_date, assigned_to_user_id, created_by_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");

    $stmt_link = $conn->prepare("
        INSERT INTO AfterSalesTasks (aftersales_id, task_id)
        VALUES (?, ?)
    ");

    foreach ($tasks as $task) {
        $template_id = $task['template_id'] ?? null;
        $assigned_to_user_id = $task['assigned_to_user_id'] ?? null;
        $t_start_date = $task['start_date'] ?? null;
        $t_end_date = $task['end_date'] ?? null;
        
        // ✅ FIX: Map status correctly to Tasks ENUM values
        $task_status = $task['status'] ?? 'Not Started';
        
        // Validate status against Tasks ENUM: 'Not Started', 'In Progress', 'Completed'
        $valid_statuses = ['Not Started', 'In Progress', 'Completed'];
        if (!in_array($task_status, $valid_statuses)) {
            $task_status = 'Not Started'; // Default to 'Not Started' if invalid
        }

        if (!$template_id) throw new Exception("Each task must have a template.");
        if (!$assigned_to_user_id) throw new Exception("Each task must have an assigned user.");

        $stmt_task->bind_param(
            "iissssii",
            $template_id,
            $project_id,
            $description,
            $task_status,  // ✅ Now using correct status
            $t_start_date,
            $t_end_date,
            $assigned_to_user_id,
            $created_by_user_id
        );
        $stmt_task->execute();
        $task_id = $stmt_task->insert_id;

        $stmt_link->bind_param("ii", $aftersales_id, $task_id);
        $stmt_link->execute();
    }

    $conn->commit();

    echo json_encode([
        'success' => true,
        'message' => 'After-sales record created with multiple tasks.',
        'aftersales_id' => $aftersales_id
    ]);

} catch (Exception $e) {
    $conn->rollback();
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}
?>