<?php
// get_ra_by_task.php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

$task_id = isset($_GET['task_id']) ? filter_var($_GET['task_id'], FILTER_VALIDATE_INT) : null;
$user_id = isset($_GET['user_id']) ? filter_var($_GET['user_id'], FILTER_VALIDATE_INT) : null;

if (!$task_id || !$user_id) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'ra_id'   => null,
        'error'   => 'Missing or invalid task_id / user_id',
    ]);
    exit;
}

try {
    // 1. Find the RA for this task (submitted first, fallback to draft)
    $stmt = $conn->prepare("
        SELECT id, status
        FROM RiskAssessments
        WHERE task_id = ?
        ORDER BY FIELD(status, 'submitted', 'draft'), id DESC
        LIMIT 1
    ");

    if (!$stmt) {
        throw new Exception('Failed to prepare statement: ' . $conn->error);
    }

    $stmt->bind_param('i', $task_id);
    $stmt->execute();
    $ra = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$ra) {
        echo json_encode(['success' => true, 'ra_id' => null]);
        exit;
    }

    // 2. Check if this user is assigned + their acknowledgment state
    $stmt2 = $conn->prepare("
        SELECT acknowledged
        FROM RiskAssessmentUsers
        WHERE risk_assessment_id = ?
          AND user_id = ?
        LIMIT 1
    ");

    if (!$stmt2) {
        throw new Exception('Failed to prepare statement: ' . $conn->error);
    }

    $stmt2->bind_param('ii', $ra['id'], $user_id);
    $stmt2->execute();
    $assignment = $stmt2->get_result()->fetch_assoc();
    $stmt2->close();
    $conn->close();

    echo json_encode([
        'success'          => true,
        'ra_id'            => (int) $ra['id'],
        'ra_status'        => $ra['status'],
        'is_assigned'      => $assignment !== null,
        'has_acknowledged' => $assignment ? (bool) $assignment['acknowledged'] : false,
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'ra_id'   => null,
        'error'   => 'Server error: ' . $e->getMessage(),
    ]);
    exit;
}