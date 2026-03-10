<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Only allow POST
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["success" => false, "error" => "Method not allowed"]);
    exit();
}

// Get and validate input
$user_id = isset($_POST['user_id']) ? (int)$_POST['user_id'] : null;
$task_id = isset($_POST['task_id']) ? (int)$_POST['task_id'] : null;
$subtask_id = isset($_POST['subtask_id']) ? (int)$_POST['subtask_id'] : null;
$progress_percent = isset($_POST['progress_percent']) ? floatval($_POST['progress_percent']) : null;
$comment = isset($_POST['comment']) ? trim($_POST['comment']) : "";

if (!$user_id || ($task_id === null && $subtask_id === null)) {
    http_response_code(400);
    echo json_encode(["success" => false, "error" => "Missing required fields"]);
    exit();
}

if ($progress_percent === null || $progress_percent < 0 || $progress_percent > 100) {
    http_response_code(400);
    echo json_encode(["success" => false, "error" => "Progress percent must be between 0 and 100"]);
    exit();
}

// Begin transaction
$conn->begin_transaction();

try {
    if ($subtask_id !== null) {
        // Check subtask exists
        $stmt = $conn->prepare("SELECT id, task_id FROM Subtasks WHERE id = ?");
        $stmt->bind_param("i", $subtask_id);
        $stmt->execute();
        $stmt->bind_result($found_subtask_id, $parent_task_id);
        if (!$stmt->fetch()) throw new Exception("Subtask not found");
        $stmt->close();

        // Insert daily log (NO file_path now)
        $stmt = $conn->prepare("INSERT INTO daily_logs (user_id, subtask_id, progress_percent, comment, created_at) VALUES (?, ?, ?, ?, NOW())");
        $stmt->bind_param("iiis", $user_id, $subtask_id, $progress_percent, $comment);
        $stmt->execute();
        $daily_log_id = $stmt->insert_id;
        $stmt->close();

        // Update subtask progress and status
        $stmt = $conn->prepare("
            UPDATE Subtasks 
            SET current_progress_percent = ?, 
                status = CASE 
                    WHEN ? >= 100 THEN 'Completed'
                    WHEN ? > 0 THEN 'In Progress'
                    ELSE 'Not Started'
                END
            WHERE id = ?
        ");
        $stmt->bind_param("dddi", $progress_percent, $progress_percent, $progress_percent, $subtask_id);
        $stmt->execute();
        $stmt->close();

        // --- Update parent task progress ---
        if ($parent_task_id) {
            $stmt = $conn->prepare("
                SELECT COUNT(*) as total,
                       SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed
                FROM Subtasks
                WHERE task_id = ?
            ");
            $stmt->bind_param("i", $parent_task_id);
            $stmt->execute();
            $result = $stmt->get_result()->fetch_assoc();
            $stmt->close();

            if ($result['total'] > 0 && $result['total'] == $result['completed']) {
                $stmt = $conn->prepare("UPDATE Tasks SET status = 'Completed', current_progress_percent = 100 WHERE id = ?");
                $stmt->bind_param("i", $parent_task_id);
                $stmt->execute();
                $stmt->close();
            } else {
                $stmt = $conn->prepare("SELECT AVG(current_progress_percent) as avg_progress FROM Subtasks WHERE task_id = ?");
                $stmt->bind_param("i", $parent_task_id);
                $stmt->execute();
                $avg_res = $stmt->get_result()->fetch_assoc();
                $stmt->close();

                $avg_progress = $avg_res['avg_progress'] ?? 0;
                $stmt = $conn->prepare("UPDATE Tasks SET current_progress_percent = ? WHERE id = ?");
                $stmt->bind_param("di", $avg_progress, $parent_task_id);
                $stmt->execute();
                $stmt->close();
            }
        }

    } else {
        // Check task exists
        $stmt = $conn->prepare("SELECT id FROM Tasks WHERE id = ?");
        $stmt->bind_param("i", $task_id);
        $stmt->execute();
        $stmt->store_result();
        if ($stmt->num_rows === 0) throw new Exception("Task not found");
        $stmt->close();

        // Insert daily log (NO file_path now)
        $stmt = $conn->prepare("INSERT INTO daily_logs (user_id, task_id, progress_percent, comment, created_at) VALUES (?, ?, ?, ?, NOW())");
        $stmt->bind_param("iiis", $user_id, $task_id, $progress_percent, $comment);
        $stmt->execute();
        $daily_log_id = $stmt->insert_id;
        $stmt->close();

        // Update task progress and status
        $stmt = $conn->prepare("
            UPDATE Tasks 
            SET current_progress_percent = ?, 
                status = CASE 
                    WHEN ? >= 100 THEN 'Completed'
                    WHEN ? > 0 THEN 'In Progress'
                    ELSE 'Not Started'
                END
            WHERE id = ?
        ");
        $stmt->bind_param("dddi", $progress_percent, $progress_percent, $progress_percent, $task_id);
        $stmt->execute();
        $stmt->close();
    }

    $conn->commit();
    echo json_encode(["success" => true, "daily_log_id" => $daily_log_id]);

} catch (Exception $e) {
    $conn->rollback();
    http_response_code(500);
    echo json_encode(["success" => false, "error" => $e->getMessage()]);
}

$conn->close();
