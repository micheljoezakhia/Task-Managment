<?php
include_once 'cors.php';
include_once 'db_connection.php';

// Auth: Check user ID from header
$issued_by_user_id = isset($_SERVER['HTTP_X_USER_ID']) ? (int)$_SERVER['HTTP_X_USER_ID'] : null;
if (!$issued_by_user_id) {
    http_response_code(401);
    echo json_encode(["error" => "Missing or invalid issued_by_user_id (user not authenticated)"]);
    exit();
}

// Parse incoming JSON
$raw = file_get_contents("php://input");
$data = json_decode($raw, true);

if (json_last_error() !== JSON_ERROR_NONE) {
    http_response_code(400);
    echo json_encode(["error" => "Invalid JSON input: " . json_last_error_msg()]);
    exit();
}

// Validate required fields
if (empty($data['risk_assessment_id']) || empty($data['location'])) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields"]);
    exit();
}

$risk_assessment_id = (int)$data['risk_assessment_id'];

// ✅ Get template_id (type_of_work) from RiskAssessments
$template_id = null;
$templateQuery = $conn->prepare("SELECT type_of_work FROM RiskAssessments WHERE id = ?");
$templateQuery->bind_param("i", $risk_assessment_id);
$templateQuery->execute();
$templateQuery->bind_result($template_id);
$templateQuery->fetch();
$templateQuery->close();

if (!$template_id) {
    http_response_code(400);
    echo json_encode(["error" => "Could not resolve template_id from Risk Assessment"]);
    exit();
}

$conn->begin_transaction();

try {
    // Insert into PTW table
    $stmt = $conn->prepare("
        INSERT INTO PTW (
            risk_assessment_id,
            issued_by_user_id,
            location,
            type_of_work,
            start_datetime,
            end_datetime,
            status,
            preliminary_site_visit,
            co_activity_risks_addressed,
            emergency_measures_defined,
            signature,
            notes,
            created_at,
            updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
    ");
    if (!$stmt) {
        throw new Exception("Prepare failed: " . $conn->error);
    }

    $preliminary_site_visit = !empty($data['preliminary_site_visit']) ? 1 : 0;
    $co_activity_risks_addressed = !empty($data['co_activity_risks_addressed']) ? 1 : 0;
    $emergency_measures_defined = !empty($data['emergency_measures_defined']) ? 1 : 0;
    $status = 'Approved';

    $stmt->bind_param(
        "iisisssiiiss",
        $risk_assessment_id,             // i
        $issued_by_user_id,              // i
        $data['location'],               // s
        $template_id,                    // ✅ int (was string name before)
        $data['start_datetime'],         // s
        $data['end_datetime'],           // s
        $status,                         // s
        $preliminary_site_visit,         // i
        $co_activity_risks_addressed,    // i
        $emergency_measures_defined,     // i
        $data['signature'],              // s
        $data['notes']                   // s
    );

    if (!$stmt->execute()) {
        throw new Exception("Execute failed: " . $stmt->error);
    }

    $ptwId = $stmt->insert_id;
    $stmt->close();

     // Update RiskAssessment status to ptw_issued
    $updateRA = $conn->prepare("UPDATE RiskAssessments SET status = 'ptw_issued' WHERE id = ?");
    $updateRA->bind_param("i", $risk_assessment_id);
    if (!$updateRA->execute()) {
        throw new Exception("Failed to update RiskAssessment status: " . $updateRA->error);
    }
    $updateRA->close();

    // Insert PTW Hazards
    if (!empty($data['hazards']) && is_array($data['hazards'])) {
        $hazardStmt = $conn->prepare("
            INSERT INTO PTWHazards (ptw_id, hazard_id, approved)
            VALUES (?, ?, ?)
        ");
        if (!$hazardStmt) {
            throw new Exception("Prepare hazard insert failed: " . $conn->error);
        }

        foreach ($data['hazards'] as $hazard) {
            $approved = !empty($hazard['approved']) ? 1 : 0;
            $hazardStmt->bind_param("iii", $ptwId, $hazard['hazard_id'], $approved);
            if (!$hazardStmt->execute()) {
                throw new Exception("Execute hazard failed: " . $hazardStmt->error);
            }
        }

        $hazardStmt->close();
    }

    $conn->commit();
    echo json_encode(["success" => true, "ptw_id" => $ptwId]);
    

} catch (Exception $e) {
    $conn->rollback();
    http_response_code(500);
    echo json_encode(["error" => "Database error: " . $e->getMessage()]);
}
