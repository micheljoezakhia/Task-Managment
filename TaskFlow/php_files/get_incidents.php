<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

try {
    // Optional filtering by PTW or project
    $ptw_id = isset($_GET['ptw_id']) ? (int)$_GET['ptw_id'] : null;
    $project_id = isset($_GET['project_id']) ? (int)$_GET['project_id'] : null;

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
            p.name AS project_name
        FROM Incidents i
        LEFT JOIN Users reporter ON i.reported_by_user_id = reporter.id
        LEFT JOIN NewProjects p ON i.project_id = p.id
        WHERE 1
    ";

    $params = [];
    $types = "";

    if ($ptw_id) {
        $sql .= " AND i.ptw_id = ?";
        $params[] = $ptw_id;
        $types .= "i";
    }
    if ($project_id) {
        $sql .= " AND i.project_id = ?";
        $params[] = $project_id;
        $types .= "i";
    }

    $sql .= " ORDER BY i.report_date DESC";

    $stmt = $conn->prepare($sql);
    if (!$stmt) throw new Exception("Prepare failed: " . $conn->error);

    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }

    if (!$stmt->execute()) throw new Exception("Execute failed: " . $stmt->error);

    $result = $stmt->get_result();
    $incidents = [];
    while ($row = $result->fetch_assoc()) {
        $incidents[] = $row;
    }

    $stmt->close();
    echo json_encode(['success' => true, 'incidents' => $incidents]);
} catch (Exception $ex) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $ex->getMessage()]);
}

$conn->close();
