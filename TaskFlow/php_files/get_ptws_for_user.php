<?php
require_once 'cors.php';
require_once 'db_connection.php';

$user_id = isset($_GET['user_id']) ? (int)$_GET['user_id'] : 0;
if (!$user_id) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Missing or invalid user ID']);
    exit;
}

try {
$stmt = $conn->prepare("
    SELECT 
        ptw.id AS ptw_id,
        ptw.risk_assessment_id,
        ptw.location,
        ptw.type_of_work,
        tt.name AS type_of_work_name,
        ptw.start_datetime,
        ptw.end_datetime,
        ptw.status,
        ra.task_description,
        ra.created_by,
        ra.responsible_user_id,
        np.name AS project_name,
        ptw.issued_by_user_id,
        u.username AS issued_by_username
    FROM PTW ptw
    INNER JOIN RiskAssessments ra ON ptw.risk_assessment_id = ra.id
    INNER JOIN NewProjects np ON ra.project_id = np.id
    INNER JOIN RiskAssessmentReports rar ON rar.risk_assessment_id = ra.id
    LEFT JOIN Users u ON ptw.issued_by_user_id = u.id
    LEFT JOIN TaskTemplates tt ON ptw.type_of_work = tt.id
    WHERE rar.user_id = ? 
      AND rar.is_submitted = 1
      AND ptw.status = 'Approved'
    ORDER BY ptw.start_datetime DESC
");


    $stmt->bind_param('i', $user_id);
    $stmt->execute();
    $result = $stmt->get_result();

    $ptws = [];
    while ($row = $result->fetch_assoc()) {
        $ptws[] = $row;
    }
    $stmt->close();

    echo json_encode(['success' => true, 'ptws' => $ptws]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Server error: ' . $e->getMessage()]);
}

?>
