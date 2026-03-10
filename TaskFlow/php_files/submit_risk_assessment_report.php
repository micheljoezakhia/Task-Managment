<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Handle POST request
$data = json_decode(file_get_contents("php://input"), true);

if (!$data || !isset($data['risk_assessment_id'], $data['user_id'], $data['acknowledgment_data'])) {
    echo json_encode([
        "success" => false,
        "message" => "Invalid input. Please check request body.",
        "received_data" => $data
    ]);
    exit;
}

$risk_assessment_id = $data['risk_assessment_id'];
$user_id = $data['user_id'];
$acknowledgment_data = json_encode($data['acknowledgment_data']);
$is_submitted = true;
$submitted_at = date('Y-m-d H:i:s');

// Check if a record already exists
$sql = "SELECT id FROM RiskAssessmentReports WHERE risk_assessment_id = ? AND user_id = ?";
$stmt = $conn->prepare($sql);
$stmt->bind_param("ii", $risk_assessment_id, $user_id);
$stmt->execute();
$stmt->store_result();

if ($stmt->num_rows > 0) {
    // Update existing
    $sql_update = "UPDATE RiskAssessmentReports SET acknowledgment_data = ?, is_submitted = ?, submitted_at = NOW() WHERE risk_assessment_id = ? AND user_id = ?";
    $stmt_update = $conn->prepare($sql_update);
    if (!$stmt_update) {
        echo json_encode(["success" => false, "message" => "Prepare failed: " . $conn->error]);
        exit;
    }
    $stmt_update->bind_param("siii", $acknowledgment_data, $is_submitted, $risk_assessment_id, $user_id);
    if (!$stmt_update->execute()) {
        echo json_encode(["success" => false, "message" => "Execute failed: " . $stmt_update->error]);
        exit;
    }
    echo json_encode(["success" => true, "action" => "updated"]);
} else {
    // Insert new
    $sql_insert = "INSERT INTO RiskAssessmentReports (risk_assessment_id, user_id, acknowledgment_data, is_submitted, submitted_at) VALUES (?, ?, ?, ?, NOW())";
    $stmt_insert = $conn->prepare($sql_insert);
    if (!$stmt_insert) {
        echo json_encode(["success" => false, "message" => "Prepare failed: " . $conn->error]);
        exit;
    }
    $stmt_insert->bind_param("iisi", $risk_assessment_id, $user_id, $acknowledgment_data, $is_submitted);
    if (!$stmt_insert->execute()) {
        echo json_encode(["success" => false, "message" => "Execute failed: " . $stmt_insert->error]);
        exit;
    }
    echo json_encode(["success" => true, "action" => "inserted"]);
}

