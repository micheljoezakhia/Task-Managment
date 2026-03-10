<?php
require_once 'db_connection.php';
require_once 'cors.php';

// Read both parameters
$risk_assessment_id = isset($_GET['risk_assessment_id']) ? (int)$_GET['risk_assessment_id'] : 0;
$report_id = isset($_GET['report_id']) ? (int)$_GET['report_id'] : 0;

if (!$risk_assessment_id || !$report_id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing or invalid risk assessment ID or report ID"]);
    exit;
}

try {
    // 1. Fetch risk assessment with creator username and task template name
    $stmtRA = $conn->prepare("
        SELECT 
            ra.*, 
            u.username,
            tt.name AS type_of_work_name       -- Added: get task/template name
        FROM RiskAssessments ra
        LEFT JOIN Users u ON ra.created_by = u.id
        LEFT JOIN TaskTemplates tt ON ra.type_of_work = tt.id   -- Added: join to get template name
        WHERE ra.id = ?
    ");
    $stmtRA->bind_param("i", $risk_assessment_id);
    $stmtRA->execute();
    $result = $stmtRA->get_result();
    $riskAssessment = $result->fetch_assoc();
    $stmtRA->close();

    if (!$riskAssessment) {
        http_response_code(404);
        echo json_encode(["error" => "Risk assessment not found"]);
        exit;
    }

    // Decode PPE list from JSON string to PHP array
    if (!empty($riskAssessment['ppe_selected'])) {
        $riskAssessment['ppe_selected'] = json_decode($riskAssessment['ppe_selected'], true);
    }

    // 2. Fetch activities with their associated hazard (via RiskAssessmentActivities)
    $stmtActs = $conn->prepare("
        SELECT 
            a.id AS activity_id, 
            a.name AS activity_name,
            raa.hazard_id,
            h.name AS hazard_name,
            h.severity,
            h.likelihood,
            h.control_measures,
            h.risk_level,
            h.additional_control_measures
        FROM Activity a
        INNER JOIN RiskAssessmentActivities raa ON raa.activity_id = a.id
        LEFT JOIN hazards h ON raa.hazard_id = h.id
        WHERE raa.risk_assessment_id = ?
    ");
    $stmtActs->bind_param("i", $risk_assessment_id);
    $stmtActs->execute();
    $resultActs = $stmtActs->get_result();
    $activities = [];

    while ($row = $resultActs->fetch_assoc()) {
        $hazard = null;

        if ($row['hazard_id']) {
            $hazard = [
                "id" => (int)$row['hazard_id'],
                "name" => $row['hazard_name'],
                "severity" => $row['severity'],
                "likelihood" => $row['likelihood'],
                "control_measures" => $row['control_measures'],
                "risk_level" => $row['risk_level'],
                "additional_control_measures" => $row['additional_control_measures']
            ];
        }

        $activities[] = [
            "activity_id" => (int)$row['activity_id'],
            "activity_name" => $row['activity_name'],
            "hazard" => $hazard
        ];
    }
    $stmtActs->close();

    // 3. Fetch acknowledgment data for this specific report
    $stmtAck = $conn->prepare("
        SELECT rar.*, u.username 
        FROM RiskAssessmentReports rar
        JOIN Users u ON rar.user_id = u.id 
        WHERE rar.risk_assessment_id = ? AND rar.id = ?
    ");
    $stmtAck->bind_param("ii", $risk_assessment_id, $report_id);
    $stmtAck->execute();
    $resultAck = $stmtAck->get_result();
    $ackRow = $resultAck->fetch_assoc();
    $stmtAck->close();

    // Decode acknowledgment_data if available
    if ($ackRow && !empty($ackRow['acknowledgment_data'])) {
        $ackRow['acknowledgment_data'] = json_decode($ackRow['acknowledgment_data'], true);
    }

    // 4. Return all data in one JSON response
    echo json_encode([
        "riskAssessment" => $riskAssessment,
        "activities" => $activities,
        "acknowledgmentData" => $ackRow
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => "Server error: " . $e->getMessage()]);
    exit;
}
