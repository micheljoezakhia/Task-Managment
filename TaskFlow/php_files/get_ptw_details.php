<?php
require_once 'cors.php';
require_once 'db_connection.php';

if (!isset($_GET['id']) || !is_numeric($_GET['id'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Invalid or missing PTW ID']);
    exit;
}

$ptw_id = (int)$_GET['id'];

// Prepare and execute PTW query
// Prepare and execute PTW query with user join
$stmt = $conn->prepare("
SELECT 
    ptw.id,
    ptw.risk_assessment_id,
    ptw.issued_by_user_id,
    u.username AS issued_by_username,
    ptw.location,
    ptw.type_of_work,
    tt.name AS type_of_work_name,
    ptw.start_datetime,
    ptw.end_datetime,
    ptw.status,
    ptw.preliminary_site_visit,
    ptw.co_activity_risks_addressed,
    ptw.emergency_measures_defined,
    ptw.created_at,
    ptw.updated_at,
    ptw.signature,
    ptw.notes,
    ra.project_id,
    ra.task_id,            -- RiskAssessment's task_id (added comma here)
    p.name AS project_name -- Project name
FROM PTW ptw
LEFT JOIN Users u ON ptw.issued_by_user_id = u.id
LEFT JOIN TaskTemplates tt ON ptw.type_of_work = tt.id
LEFT JOIN RiskAssessments ra ON ptw.risk_assessment_id = ra.id
LEFT JOIN NewProjects p ON ra.project_id = p.id
WHERE ptw.id = ?
LIMIT 1

");

if (!$stmt) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Prepare failed: ' . $conn->error]);
    exit;
}

$stmt->bind_param('i', $ptw_id);

if (!$stmt->execute()) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Execute failed: ' . $stmt->error]);
    exit;
}

$result = $stmt->get_result();
$ptw = $result->fetch_assoc();

if (!$ptw) {
    http_response_code(404);
    echo json_encode(['success' => false, 'error' => 'PTW not found']);
    exit;
}

// Convert int/bit fields to boolean
$ptw['preliminary_site_visit'] = (bool)$ptw['preliminary_site_visit'];
$ptw['co_activity_risks_addressed'] = (bool)$ptw['co_activity_risks_addressed'];
$ptw['emergency_measures_defined'] = (bool)$ptw['emergency_measures_defined'];

$stmt->close();

// Fetch hazards for this PTW with enhanced details
$stmtHazards = $conn->prepare("
    SELECT 
        ph.id,
        ph.ptw_id,
        ph.hazard_id,
        ph.approved,
        hz.name AS hazard_name,
        hz.severity,
        hz.likelihood,
        hz.control_measures,
        hz.risk_level,
        hz.activity_id,
        act.name AS activity_name,
        hz.additional_control_measures
    FROM PTWHazards ph
    LEFT JOIN hazards hz ON ph.hazard_id = hz.id
    LEFT JOIN Activity act ON hz.activity_id = act.id
    WHERE ph.ptw_id = ?
");

if (!$stmtHazards) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Prepare failed: ' . $conn->error]);
    exit;
}

$stmtHazards->bind_param('i', $ptw_id);

if (!$stmtHazards->execute()) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Execute failed: ' . $stmtHazards->error]);
    exit;
}

$resultHazards = $stmtHazards->get_result();
$hazards = [];

while ($row = $resultHazards->fetch_assoc()) {
    $row['approved'] = (bool)$row['approved'];
    $hazards[] = $row;
}

$stmtHazards->close();

echo json_encode([
    'success' => true,
    'ptw' => $ptw,
    'hazards' => $hazards,
]);