<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Ensure correct encoding for Arabic output
header('Content-Type: application/json; charset=utf-8');

// Get activity_id if provided
$activityId = $_GET['activity_id'] ?? null;

try {
    if ($activityId) {
        $stmt = $conn->prepare('
            SELECT id, name, name_ar, severity, likelihood, control_measures, control_measures_ar, additional_control_measures, additional_control_measures_ar, risk_level, activity_id 
            FROM hazards 
            WHERE activity_id = ? 
            ORDER BY name ASC
        ');
        $stmt->bind_param('i', $activityId);
        $stmt->execute();
        $result = $stmt->get_result();
    } else {
        $result = $conn->query('
            SELECT id, name, name_ar, severity, likelihood, control_measures, control_measures_ar, additional_control_measures, additional_control_measures_ar, risk_level, activity_id 
            FROM hazards 
            ORDER BY name ASC
        ');
    }

    $hazards = [];
    while ($h = $result->fetch_assoc()) {
        $hazards[] = [
            'id' => (int)$h['id'],
            'name' => $h['name'],
            'name_ar' => $h['name_ar'] ?? '',
            'severity' => (int)$h['severity'],
            'likelihood' => (int)$h['likelihood'],
            'controlMeasures' => $h['control_measures'],
            'controlMeasures_ar' => $h['control_measures_ar'] ?? '',
            'additionalControlMeasures' => $h['additional_control_measures'],
            'additionalControlMeasures_ar' => $h['additional_control_measures_ar'] ?? '',
            'riskLevel' => (int)$h['risk_level'],
            'activityId' => (int)$h['activity_id'],
        ];
    }

    echo json_encode(['hazards' => $hazards], JSON_UNESCAPED_UNICODE);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['error' => 'Server error: ' . $e->getMessage()]);
}

$conn->close();
