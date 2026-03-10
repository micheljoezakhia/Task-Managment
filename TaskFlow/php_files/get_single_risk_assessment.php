<?php
require_once 'cors.php';
require_once 'db_connection.php';

$id = $_GET['id'] ?? null;

if (!$id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing risk assessment ID"]);
    exit();
}

try {
    // Fetch main risk assessment data
    $stmt = $conn->prepare("
        SELECT ra.*, p.name AS project_name
        FROM RiskAssessments ra
        LEFT JOIN NewProjects p ON ra.project_id = p.id
        WHERE ra.id = ?
    ");
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $result = $stmt->get_result();
    $riskAssessment = $result->fetch_assoc();
    $stmt->close();

    if (!$riskAssessment) {
        http_response_code(404);
        echo json_encode(["error" => "Risk assessment not found"]);
        exit();
    }

    // Fetch linked activities for this risk assessment
    $activities = [];
    $stmtActivities = $conn->prepare("
        SELECT a.id AS activity_id, a.name AS activity_name
        FROM RiskAssessmentActivities raa
        INNER JOIN Activity a ON raa.activity_id = a.id
        WHERE raa.risk_assessment_id = ?
    ");
    if (!$stmtActivities) {
        throw new Exception("Prepare failed (activities): " . $conn->error);
    }
    $stmtActivities->bind_param("i", $riskAssessment['id']);
    $stmtActivities->execute();
    $resultActivities = $stmtActivities->get_result();
    $activityRows = $resultActivities->fetch_all(MYSQLI_ASSOC);
    $stmtActivities->close();

    // For each activity, fetch its hazards
    foreach ($activityRows as $act) {
        $stmtHazards = $conn->prepare("
            SELECT id, name, severity, likelihood, control_measures, risk_level, additional_control_measures
            FROM hazards
            WHERE activity_id = ?
        ");
        if (!$stmtHazards) {
            throw new Exception("Prepare failed (hazards): " . $conn->error);
        }
        $stmtHazards->bind_param("i", $act['activity_id']);
        $stmtHazards->execute();
        $resultHazards = $stmtHazards->get_result();
        $hazards = $resultHazards->fetch_all(MYSQLI_ASSOC);
        $stmtHazards->close();

        $activities[] = [
            "activity_id" => $act['activity_id'],
            "activity_name" => $act['activity_name'],
            "hazards" => $hazards
        ];
    }

    $riskAssessment['activities'] = $activities;

    echo json_encode($riskAssessment, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database error: " . $e->getMessage()]);
    exit();
}
