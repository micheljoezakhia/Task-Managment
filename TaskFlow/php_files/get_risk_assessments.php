<?php
require_once 'db_connection.php';
require_once 'cors.php';

$user_id = $_GET['user_id'] ?? null;
$is_admin = filter_var($_GET['is_admin'] ?? false, FILTER_VALIDATE_BOOLEAN);
$teams_led_raw = $_GET['teams_led'] ?? '';
$teams_led = array_filter(array_map('intval', explode(',', $teams_led_raw)));

if (!$user_id) {
    echo json_encode(["error" => "Missing user_id"]);
    exit;
}

$result = null; // Initialize result variable

if ($is_admin) {
    // Admin: fetch all Risk Assessments
    $query = "
        SELECT 
            ra.id,
            ra.project_id,
            ra.type_of_work,
            ra.task_description,
            ra.status,
            ra.created_at,
            ra.created_by,
            u.username AS created_by_name,
            p.name AS project_name,
            tt.name AS type_of_work_name,
            IFNULL(assigned_counts.assigned_count, 0) AS expected_count,
            IFNULL(submitted_counts.submitted_count, 0) AS submitted_count
        FROM RiskAssessments ra
        LEFT JOIN NewProjects p ON ra.project_id = p.id
        LEFT JOIN TaskTemplates tt ON ra.type_of_work = tt.id
        LEFT JOIN Users u ON ra.created_by = u.id
        LEFT JOIN (
            SELECT risk_assessment_id, COUNT(*) AS assigned_count
            FROM RiskAssessmentUsers
            GROUP BY risk_assessment_id
        ) AS assigned_counts ON assigned_counts.risk_assessment_id = ra.id
        LEFT JOIN (
            SELECT risk_assessment_id, COUNT(DISTINCT user_id) AS submitted_count
            FROM RiskAssessmentReports
            WHERE is_submitted = 1
            GROUP BY risk_assessment_id
        ) AS submitted_counts ON submitted_counts.risk_assessment_id = ra.id
        ORDER BY ra.created_at DESC
    ";
    $result = $conn->query($query);

} elseif (!empty($teams_led)) {
    // Team Leader: RiskAssessments assigned to users in their teams
    $placeholders = implode(',', array_fill(0, count($teams_led), '?'));

    $sql = "
        SELECT 
            ra.id,
            ra.project_id,
            ra.type_of_work,
            ra.task_description,
            ra.status,
            ra.created_at,
            ra.created_by,
            u.username AS created_by_name,
            p.name AS project_name,
            tt.name AS type_of_work_name,
            IFNULL(assigned_counts.assigned_count, 0) AS expected_count,
            IFNULL(submitted_counts.submitted_count, 0) AS submitted_count
        FROM RiskAssessments ra
        LEFT JOIN NewProjects p ON ra.project_id = p.id
        LEFT JOIN TaskTemplates tt ON ra.type_of_work = tt.id
        LEFT JOIN Users u ON ra.created_by = u.id
        LEFT JOIN (
            SELECT risk_assessment_id, COUNT(*) AS assigned_count
            FROM RiskAssessmentUsers
            GROUP BY risk_assessment_id
        ) AS assigned_counts ON assigned_counts.risk_assessment_id = ra.id
        LEFT JOIN (
            SELECT risk_assessment_id, COUNT(DISTINCT user_id) AS submitted_count
            FROM RiskAssessmentReports
            WHERE is_submitted = 1
            GROUP BY risk_assessment_id
        ) AS submitted_counts ON submitted_counts.risk_assessment_id = ra.id
        WHERE ra.id IN (
            SELECT rau.risk_assessment_id
            FROM RiskAssessmentUsers rau
            INNER JOIN UserTeams ut ON rau.user_id = ut.user_id
            WHERE ut.team_id IN ($placeholders)
        )
        ORDER BY ra.created_at DESC
    ";

    $stmt = $conn->prepare($sql);
    $types = str_repeat('i', count($teams_led));
    $stmt->bind_param($types, ...$teams_led);
    $stmt->execute();
    $result = $stmt->get_result();

} else {
    // Regular User: only their assigned or responsible RiskAssessments
    $stmt = $conn->prepare("
        SELECT 
            ra.id,
            ra.project_id,
            ra.type_of_work,
            ra.task_description,
            ra.status,
            ra.created_at,
            ra.created_by,
            u.username AS created_by_name,
            p.name AS project_name,
            tt.name AS type_of_work_name,
            IFNULL(assigned_counts.assigned_count, 0) AS expected_count,
            IFNULL(submitted_counts.submitted_count, 0) AS submitted_count,
            rau.acknowledged,
            rau.acknowledged_at,
            rar.is_submitted
        FROM RiskAssessments ra
        LEFT JOIN RiskAssessmentUsers rau ON ra.id = rau.risk_assessment_id AND rau.user_id = ?
        LEFT JOIN RiskAssessmentReports rar ON ra.id = rar.risk_assessment_id AND rar.user_id = ?
        LEFT JOIN NewProjects p ON ra.project_id = p.id
        LEFT JOIN TaskTemplates tt ON ra.type_of_work = tt.id
        LEFT JOIN Users u ON ra.created_by = u.id
        LEFT JOIN (
            SELECT risk_assessment_id, COUNT(*) AS assigned_count
            FROM RiskAssessmentUsers
            GROUP BY risk_assessment_id
        ) AS assigned_counts ON assigned_counts.risk_assessment_id = ra.id
        LEFT JOIN (
            SELECT risk_assessment_id, COUNT(DISTINCT user_id) AS submitted_count
            FROM RiskAssessmentReports
            WHERE is_submitted = 1
            GROUP BY risk_assessment_id
        ) AS submitted_counts ON submitted_counts.risk_assessment_id = ra.id
        WHERE ra.responsible_user_id = ? OR rau.user_id = ?
        ORDER BY ra.created_at DESC
    ");
    $stmt->bind_param("iiii", $user_id, $user_id, $user_id, $user_id);
    $stmt->execute();
    $result = $stmt->get_result();
}

$assessments = [];
while ($row = $result->fetch_assoc()) {
    $row['is_submitted'] = isset($row['is_submitted']) ? (bool)$row['is_submitted'] : false;
    $row['submitted_count'] = (int)$row['submitted_count'];
    $row['expected_count'] = (int)$row['expected_count'];
    $assessments[] = $row;
}

echo json_encode($assessments);
