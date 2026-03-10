<?php
require_once 'db_connection.php';
require_once 'cors.php';

$id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
if (!$id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing or invalid id"]);
    exit;
}

try {
    // Fetch risk assessment with username, project details, and TEMPLATE NAME joined
    $stmtRA = $conn->prepare("
        SELECT 
            ra.*, 
            u.username,
            tt.name AS type_of_work_name,
            p.name AS project_name,
            p.general_plan_attachment
        FROM RiskAssessments ra
        LEFT JOIN Users u ON ra.created_by = u.id
        LEFT JOIN TaskTemplates tt ON ra.type_of_work = tt.id
        LEFT JOIN NewProjects p ON ra.project_id = p.id
        WHERE ra.id = ?
    ");
    $stmtRA->bind_param("i", $id);
    $stmtRA->execute();
    $result = $stmtRA->get_result();
    $riskAssessment = $result->fetch_assoc();
    $stmtRA->close();

    if (!$riskAssessment) {
        http_response_code(404);
        echo json_encode(["error" => "Risk assessment not found"]);
        exit;
    }

    // Fetch activities + specific assigned hazard for this risk assessment
    $stmtActs = $conn->prepare("
        SELECT 
            a.id AS activity_id, 
            a.name AS activity_name,
            a.name_ar AS activity_name_ar,
            h.id AS hazard_id,
            h.name AS hazard_name,
            h.name_ar AS hazard_name_ar,
            h.severity,
            h.likelihood,
            h.control_measures,
            h.control_measures_ar,
            h.risk_level,
            h.additional_control_measures,
            h.additional_control_measures_ar
        FROM RiskAssessmentActivities raa
        INNER JOIN Activity a ON raa.activity_id = a.id
        LEFT JOIN hazards h ON raa.hazard_id = h.id
        WHERE raa.risk_assessment_id = ?
    ");
    $stmtActs->bind_param("i", $id);
    $stmtActs->execute();
    $resultActs = $stmtActs->get_result();

    $activities = [];
    while ($row = $resultActs->fetch_assoc()) {
        $activities[] = [
            "activity_id" => (int)$row['activity_id'],
            "activity_name" => $row['activity_name'],
            "activity_name_ar" => $row['activity_name_ar'],
            "hazard" => $row['hazard_id'] ? [
                "id" => (int)$row['hazard_id'],
                "name" => $row['hazard_name'],
                "name_ar" => $row['hazard_name_ar'],
                "severity" => $row['severity'],
                "likelihood" => $row['likelihood'],
                "control_measures" => $row['control_measures'],
                "control_measures_ar" => $row['control_measures_ar'] ?? "",
                "risk_level" => $row['risk_level'],
                "additional_control_measures" => $row['additional_control_measures'],
                "additional_control_measures_ar" => $row['additional_control_measures_ar'] ?? ""
            ] : null
        ];
    }
    $stmtActs->close();

    echo json_encode([
        "riskAssessment" => $riskAssessment,
        "activities" => $activities
    ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database error: " . $e->getMessage()]);
    exit;
}