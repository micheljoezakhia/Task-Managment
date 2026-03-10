<?php
/**
 * Bulk Add Tasks API Endpoint (Per-Task Team Support)
 * 
 * Efficiently creates multiple tasks in a single transaction
 * Each task can now have its own team_id
 * Uses prepared statements for optimal performance and security
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-User-Id, X-User-Role, X-Teams-Led');

// Handle preflight requests
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Only allow POST requests
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Method not allowed']);
    exit();
}

// Include database connection
require_once 'db_connection.php';

try {
    // Get JSON input
    $input = file_get_contents('php://input');
    $data = json_decode($input, true);

    // Validate input
    if (!isset($data['tasks']) || !is_array($data['tasks']) || empty($data['tasks'])) {
        throw new Exception('Tasks array is required and cannot be empty');
    }

    if (!isset($data['project_id']) || empty($data['project_id'])) {
        throw new Exception('Project ID is required');
    }

    if (!isset($data['created_by_user_id']) || empty($data['created_by_user_id'])) {
        throw new Exception('Created by user ID is required');
    }

    // Extract common data
    $project_id = intval($data['project_id']);
    $created_by_user_id = intval($data['created_by_user_id']);
    $tasks = $data['tasks'];

    // Validate we have at least one task
    if (count($tasks) === 0) {
        throw new Exception('At least one task is required');
    }

    // Validate maximum batch size (prevent abuse)
    if (count($tasks) > 100) {
        throw new Exception('Maximum 100 tasks can be created at once');
    }

    // Start transaction for atomic operation
    $conn->begin_transaction();

    // Prepare the INSERT statement for tasks
    $stmt = $conn->prepare("
        INSERT INTO Tasks (
            template_id,
            project_id,
            title,
            description,
            status,
            start_date,
            due_date,
            assigned_to_user_id,
            created_by_user_id,
            current_progress_percent,
            created_at,
            updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NOW(), NOW())
    ");

    if (!$stmt) {
        throw new Exception('Failed to prepare statement: ' . $conn->error);
    }

    $created_count = 0;
    $created_task_ids = [];
    $errors = [];

    // Get all unique template IDs for batch fetching template names
    $template_ids = array_unique(array_column($tasks, 'template_id'));
    $template_names = [];

    if (!empty($template_ids)) {
        $placeholders = str_repeat('?,', count($template_ids) - 1) . '?';
        $template_stmt = $conn->prepare("SELECT id, name FROM TaskTemplates WHERE id IN ($placeholders)");
        
        if ($template_stmt) {
            $template_stmt->bind_param(str_repeat('i', count($template_ids)), ...$template_ids);
            $template_stmt->execute();
            $result = $template_stmt->get_result();
            
            while ($row = $result->fetch_assoc()) {
                $template_names[$row['id']] = $row['name'];
            }
            
            $template_stmt->close();
        }
    }

    // Insert each task
    foreach ($tasks as $index => $task) {
        try {
            // Validate required fields for this task
            if (!isset($task['template_id']) || empty($task['template_id'])) {
                $errors[] = "Task #" . ($index + 1) . ": Template ID is required";
                continue;
            }

            // 🆕 Validate team_id is present for each task
            if (!isset($task['team_id']) || empty($task['team_id'])) {
                $errors[] = "Task #" . ($index + 1) . ": Team ID is required";
                continue;
            }

            $template_id = intval($task['template_id']);
            $team_id = intval($task['team_id']);
            $description = isset($task['description']) ? trim($task['description']) : '';
            $status = isset($task['status']) ? $task['status'] : 'Not Started';
            $start_date = isset($task['start_date']) && !empty($task['start_date']) ? $task['start_date'] : null;
            $due_date = isset($task['due_date']) && !empty($task['due_date']) ? $task['due_date'] : null;
            $assigned_to_user_id = isset($task['assigned_to_user_id']) ? intval($task['assigned_to_user_id']) : $created_by_user_id;

            // Get template name for task title
            $title = isset($template_names[$template_id]) ? $template_names[$template_id] : "Task #" . ($index + 1);

            // Validate status
            $valid_statuses = ['Not Started', 'In Progress', 'Completed'];
            if (!in_array($status, $valid_statuses)) {
                $status = 'Not Started';
            }

            // Bind parameters and execute
            $stmt->bind_param(
                "iissssiii",
                $template_id,          // template_id
                $project_id,           // project_id
                $title,                // title (from template name)
                $description,          // description
                $status,               // status
                $start_date,           // start_date
                $due_date,             // due_date
                $assigned_to_user_id,  // assigned_to_user_id
                $created_by_user_id    // created_by_user_id
            );

            if ($stmt->execute()) {
                $created_count++;
                $task_id = $conn->insert_id;
                $created_task_ids[] = $task_id;

                // 🆕 OPTIONAL: Create relationship in ProjectTeams if needed
                // This ensures the team is linked to the project
                // You can uncomment this if you want to auto-create ProjectTeams entries
                /*
                $check_stmt = $conn->prepare("
                    SELECT id FROM ProjectTeams 
                    WHERE project_id = ? AND team_id = ?
                ");
                $check_stmt->bind_param("ii", $project_id, $team_id);
                $check_stmt->execute();
                $check_result = $check_stmt->get_result();
                
                if ($check_result->num_rows === 0) {
                    // Team not assigned to project yet, create the relationship
                    $team_assign_stmt = $conn->prepare("
                        INSERT INTO ProjectTeams (project_id, team_id, assigned_at)
                        VALUES (?, ?, NOW())
                    ");
                    $team_assign_stmt->bind_param("ii", $project_id, $team_id);
                    $team_assign_stmt->execute();
                    $team_assign_stmt->close();
                }
                $check_stmt->close();
                */

            } else {
                $errors[] = "Task #" . ($index + 1) . ": " . $stmt->error;
            }

        } catch (Exception $e) {
            $errors[] = "Task #" . ($index + 1) . ": " . $e->getMessage();
        }
    }

    $stmt->close();

    // If no tasks were created successfully, rollback
    if ($created_count === 0) {
        $conn->rollback();
        throw new Exception('Failed to create any tasks. Errors: ' . implode('; ', $errors));
    }

    // Commit the transaction
    $conn->commit();

    // Prepare success response
    $response = [
        'success' => true,
        'created_count' => $created_count,
        'total_attempted' => count($tasks),
        'task_ids' => $created_task_ids,
        'message' => "$created_count task(s) created successfully"
    ];

    // Include errors if any tasks failed
    if (!empty($errors)) {
        $response['partial_success'] = true;
        $response['errors'] = $errors;
        $response['message'] .= ' (' . count($errors) . ' task(s) failed)';
    }

    echo json_encode($response);

} catch (Exception $e) {
    // Rollback transaction on error
    if (isset($conn) && $conn->connect_errno === 0) {
        $conn->rollback();
    }

    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error' => $e->getMessage()
    ]);
} finally {
    // Close connection
    if (isset($conn)) {
        $conn->close();
    }
}
?>