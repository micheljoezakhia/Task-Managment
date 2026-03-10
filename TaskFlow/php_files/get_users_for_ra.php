<?php
// get_users_for_ra.php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

$risk_assessment_id = isset($_GET['ra_id']) ? filter_var($_GET['ra_id'], FILTER_VALIDATE_INT) : null;

if (!$risk_assessment_id) {
    http_response_code(400);
    echo json_encode([
        'success' => false,
        'error'   => 'Missing or invalid risk assessment ID',
    ]);
    exit;
}

try {
    // Join RiskAssessmentReports so that a submitted report ALSO counts as
    // acknowledged — covers the case where submit_risk_assessment_report.php
    // writes to RiskAssessmentReports but never flips RiskAssessmentUsers.acknowledged.
    // Either column being truthy = user has acknowledged.
    $stmt = $conn->prepare("
        SELECT
            u.id,
            u.username,
            rau.acknowledged                AS ack_flag,
            COALESCE(rar.is_submitted, 0)   AS report_submitted
        FROM Users u
        INNER JOIN RiskAssessmentUsers rau
               ON u.id                    = rau.user_id
              AND rau.risk_assessment_id  = ?
        LEFT JOIN RiskAssessmentReports rar
               ON rar.user_id             = u.id
              AND rar.risk_assessment_id  = ?
              AND rar.is_submitted        = 1
    ");

    if (!$stmt) {
        throw new Exception('Failed to prepare statement: ' . $conn->error);
    }

    $stmt->bind_param('ii', $risk_assessment_id, $risk_assessment_id);
    $stmt->execute();

    $result = $stmt->get_result();
    $users  = [];

    while ($row = $result->fetch_assoc()) {
        $users[] = [
            'id'               => (int)  $row['id'],
            'username'         =>        $row['username'],
            'has_acknowledged' => (bool) ($row['ack_flag'] || $row['report_submitted']),
        ];
    }

    $stmt->close();
    $conn->close();

    echo json_encode([
        'success' => true,
        'users'   => $users,
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error'   => 'Server error: ' . $e->getMessage(),
    ]);
    exit;
}