<?php
include_once 'cors.php';
include_once 'db_connection.php';

// Get headers for authentication
$userId = $_SERVER['HTTP_X_USER_ID'] ?? null;
$userRole = $_SERVER['HTTP_X_USER_ROLE'] ?? null;

if (!$userId || !$userRole) {
    http_response_code(401);
    echo json_encode(["status" => "error", "message" => "Unauthorized: Missing headers"]);
    exit();
}

// Only admin or team_leader allowed
if (!in_array($userRole, ['admin', 'team_leader'])) {
    http_response_code(403);
    echo json_encode(["status" => "error", "message" => "Forbidden: Insufficient permissions"]);
    exit();
}

// Read input JSON
$input = json_decode(file_get_contents("php://input"), true);
if (!$input || !isset($input['risk_assessment_id']) || !isset($input['user_ids']) || !is_array($input['user_ids'])) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Invalid input"]);
    exit();
}

$risk_assessment_id = intval($input['risk_assessment_id']);
$user_ids = array_map('intval', $input['user_ids']);

$conn->autocommit(false); // Start transaction

try {
    // Check if RA exists
    $stmt = $conn->prepare("SELECT id FROM RiskAssessments WHERE id = ?");
    $stmt->bind_param("i", $risk_assessment_id);
    $stmt->execute();
    $result = $stmt->get_result();
    if ($result->num_rows === 0) {
        throw new Exception("Risk Assessment not found");
    }
    $stmt->close();

    // Validate each user ID exists
    $placeholders = implode(',', array_fill(0, count($user_ids), '?'));
    $types = str_repeat('i', count($user_ids));
    $sql = "SELECT id FROM Users WHERE id IN ($placeholders)";
    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$user_ids);
    $stmt->execute();
    $result = $stmt->get_result();

    $foundUsers = [];
    while ($row = $result->fetch_assoc()) {
        $foundUsers[] = $row['id'];
    }
    $stmt->close();

    if (count($foundUsers) !== count($user_ids)) {
        throw new Exception("One or more users not found");
    }

    // Delete existing assignments for this Risk Assessment
    $stmt = $conn->prepare("DELETE FROM RiskAssessmentUsers WHERE risk_assessment_id = ?");
    $stmt->bind_param("i", $risk_assessment_id);
    $stmt->execute();
    $stmt->close();

    // Insert new assignments with acknowledged = 0
    $stmt = $conn->prepare("INSERT INTO RiskAssessmentUsers (risk_assessment_id, user_id, acknowledged) VALUES (?, ?, 0)");
    foreach ($user_ids as $uid) {
        $stmt->bind_param("ii", $risk_assessment_id, $uid);
        $stmt->execute();
    }
    $stmt->close();

    $conn->commit();

    echo json_encode(["status" => "success", "message" => "Users assigned successfully"]);

} catch (Exception $e) {
    $conn->rollback();
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}

$conn->autocommit(true); // Restore autocommit
