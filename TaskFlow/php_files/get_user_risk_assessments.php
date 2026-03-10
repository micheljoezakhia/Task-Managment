<?php
require_once 'cors.php';
require_once 'db_connection.php';

$userId = isset($_GET['userId']) ? intval($_GET['userId']) : 0;
if ($userId <= 0) {
    echo json_encode(['error' => 'Invalid user id']);
    exit;
}

$sql = "SELECT ra.id, ra.project_id, ra.location, ra.created_at AS date, rau.acknowledged, rau.acknowledged_at
        FROM RiskAssessmentUsers rau
        JOIN RiskAssessments ra ON rau.id = ra.id
        JOIN Users u ON rau.user_id = u.id
        WHERE rau.user_id = ? AND u.is_active = 1
        ORDER BY ra.created_at DESC";


$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $userId);
$stmt->execute();
$result = $stmt->get_result();

$assessments = [];
while ($row = $result->fetch_assoc()) {
    $assessments[] = $row;
}

echo json_encode(['riskAssessments' => $assessments]);

$stmt->close();
$conn->close();
