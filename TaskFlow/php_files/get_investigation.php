<?php
// get_investigation.php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

$incident_id = isset($_GET['incident_id']) ? intval($_GET['incident_id']) : 0;

if (!$incident_id) {
    echo json_encode(['success' => false, 'error' => 'Missing incident_id']);
    exit;
}

// Fetch incident info
$incident_stmt = $conn->prepare("
    SELECT 
        inc.incident_id,
        inc.ptw_id,
        ra.project_id,
        np.name AS project_name,
        tt.name AS type_of_work_name,
        u.username AS reported_by_username,
        inc.report_date,
        inc.severity,
        inc.description,
        inc.ppe_worn,
        inc.environment_conditions
    FROM Incidents inc
    LEFT JOIN Users u ON inc.reported_by_user_id = u.id
    LEFT JOIN PTW ptw ON inc.ptw_id = ptw.id
    LEFT JOIN RiskAssessments ra ON ptw.risk_assessment_id = ra.id
    LEFT JOIN NewProjects np ON ra.project_id = np.id
    LEFT JOIN TaskTemplates tt ON ptw.type_of_work = tt.id
    WHERE inc.incident_id = ?
    LIMIT 1
");

$incident_stmt->bind_param("i", $incident_id);
$incident_stmt->execute();
$incident_result = $incident_stmt->get_result();
$incident = $incident_result->fetch_assoc();

// Fetch assigned users from IncidentUsers table
$users_stmt = $conn->prepare("
    SELECT u.id, u.username
    FROM Users u
    JOIN IncidentUsers iu ON iu.user_id = u.id
    WHERE iu.incident_id = ?
");
$users_stmt->bind_param("i", $incident_id);
$users_stmt->execute();
$users_result = $users_stmt->get_result();
$assigned_users = [];
while ($row = $users_result->fetch_assoc()) {
    $assigned_users[] = $row;
}

// Fetch investigation info with responsible person's name and reviewed by name
$inv_stmt = $conn->prepare("
    SELECT i.*, 
           u1.username AS responsible_person_name,
           u2.username AS reviewed_by_name
    FROM incident_investigation i
    LEFT JOIN Users u1 ON i.responsible_person_id = u1.id
    LEFT JOIN Users u2 ON i.reviewed_by_id = u2.id
    WHERE i.incident_id = ?
    LIMIT 1
");
$inv_stmt->bind_param("i", $incident_id);
$inv_stmt->execute();
$inv_result = $inv_stmt->get_result();
$investigation = $inv_result->fetch_assoc();



echo json_encode([
    'success' => true,
    'incident' => $incident,
    'assigned_users' => $assigned_users,
    'investigation' => $investigation
]);
?>
