<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

// Validate incident_id input
if (!isset($_GET['incident_id']) || !is_numeric($_GET['incident_id'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'error' => 'Invalid or missing incident_id']);
    exit;
}

$incident_id = (int)$_GET['incident_id'];

try {
    // --------------------------
    // Fetch Incident Base Details
    // --------------------------
    $sql = "
        SELECT 
            i.incident_id,
            i.ptw_id,
            i.ra_id,
            i.task_id,
            i.project_id,
            i.report_date,
            i.reported_by_user_id,
            reporter.username AS reported_by_username,
            i.severity,
            i.description,
            i.status,
            i.photo_path,
            i.ppe_worn,
            i.environment_conditions,

            -- PTW details
            ptw.location AS ptw_location,
            ptw.type_of_work AS ptw_type_of_work,
            tt.name AS type_of_work_name,
            ptw.start_datetime AS ptw_start_datetime,
            ptw.end_datetime AS ptw_end_datetime,
            ptw.status AS ptw_status,

            -- RiskAssessment details
            ra.project_id AS ra_project_id,

            -- Project details
            p.name AS project_name,

            -- Task info (if Tasks table exists)
            t.title AS task_title

        FROM Incidents i
        LEFT JOIN Users reporter ON i.reported_by_user_id = reporter.id
        LEFT JOIN PTW ptw ON i.ptw_id = ptw.id
        LEFT JOIN TaskTemplates tt ON ptw.type_of_work = tt.id
        LEFT JOIN RiskAssessments ra ON i.ra_id = ra.id
        LEFT JOIN NewProjects p ON ra.project_id = p.id
        LEFT JOIN Tasks t ON i.task_id = t.id
        WHERE i.incident_id = ?
        LIMIT 1
    ";

    $stmt = $conn->prepare($sql);
    if (!$stmt) throw new Exception('Prepare failed: ' . $conn->error);

    $stmt->bind_param('i', $incident_id);
    if (!$stmt->execute()) throw new Exception('Execute failed: ' . $stmt->error);

    $result = $stmt->get_result();
    $incident = $result->fetch_assoc();
    $stmt->close();

    if (!$incident) {
        http_response_code(404);
        echo json_encode(['success' => false, 'error' => 'Incident not found']);
        exit;
    }

    // --------------------------
    // Fetch Assigned Users
    // --------------------------
    $stmt = $conn->prepare("
        SELECT u.id, u.username
        FROM IncidentUsers iu
        JOIN Users u ON iu.user_id = u.id
        WHERE iu.incident_id = ?
    ");
    $stmt->bind_param('i', $incident_id);
    $stmt->execute();
    $usersResult = $stmt->get_result();
    $assignedUsers = [];
    while ($row = $usersResult->fetch_assoc()) {
        $assignedUsers[] = $row;
    }
    $stmt->close();

    // --------------------------
    // Fetch Investigation (with reviewer/responsible names)
    // --------------------------
    $stmt = $conn->prepare("
        SELECT ii.*,
               rp.username AS responsible_person_name,
               rv.username AS reviewed_by_name
        FROM incident_investigation ii
        LEFT JOIN Users rp ON ii.responsible_person_id = rp.id
        LEFT JOIN Users rv ON ii.reviewed_by_id = rv.id
        WHERE ii.incident_id = ?
        LIMIT 1
    ");
    $stmt->bind_param('i', $incident_id);
    $stmt->execute();
    $investigationResult = $stmt->get_result();
    $investigation = $investigationResult->fetch_assoc();
    $stmt->close();

    echo json_encode([
        'success' => true,
        'incident' => $incident,
        'assigned_users' => $assignedUsers,
        'investigation' => $investigation ?: null
    ]);

} catch (Exception $ex) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $ex->getMessage()]);
}

$conn->close();
