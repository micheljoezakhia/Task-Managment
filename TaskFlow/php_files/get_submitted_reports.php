<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Input validation
$risk_assessment_id = $_GET['id'] ?? null;
$user_id = $_GET['user_id'] ?? null;
$user_role = $_GET['role'] ?? null;
$teams_led_raw = $_GET['teams_led'] ?? '';
$teams_led = array_filter(array_map('intval', explode(',', $teams_led_raw)));

if (!$risk_assessment_id || !$user_id || !$user_role) {
    echo json_encode(["success" => false, "message" => "Missing required parameters."]);
    exit;
}

// Step 1: Fetch all assigned users (from RiskAssessmentUsers)
$assignedUsersSql = "
    SELECT u.id, u.username
    FROM RiskAssessmentUsers rau
    INNER JOIN Users u ON rau.user_id = u.id
    WHERE rau.risk_assessment_id = ?
";
$params = [$risk_assessment_id];
$types = "i";

// Apply role-based filtering
if ($user_role === 'user') {
    $assignedUsersSql .= " AND u.id = ?";
    $params[] = $user_id;
    $types .= "i";
} elseif (($user_role === 'teamLeader' || $user_role === 'team_leader') && !empty($teams_led)) {
    $placeholders = implode(',', array_fill(0, count($teams_led), '?'));
    $assignedUsersSql .= "
        AND u.id IN (
            SELECT ut.user_id
            FROM UserTeams ut
            WHERE ut.team_id IN ($placeholders)
        )
    ";
    $params = array_merge($params, $teams_led);
    $types .= str_repeat("i", count($teams_led));
}

$stmt = $conn->prepare($assignedUsersSql);
if (!$stmt) {
    echo json_encode(["success" => false, "message" => "Prepare failed: " . $conn->error]);
    exit;
}
$stmt->bind_param($types, ...$params);
$stmt->execute();
$assignedResult = $stmt->get_result();

$assignedUsers = [];
while ($row = $assignedResult->fetch_assoc()) {
    $assignedUsers[$row['id']] = [
        "user_id" => $row['id'],
        "username" => $row['username'],
        "submitted" => false,
        "report_id" => null,
        "submitted_at" => null,
    ];
}

// Step 2: Fetch submitted reports from RiskAssessmentReports
$reportSql = "
    SELECT id AS report_id, user_id, submitted_at
    FROM RiskAssessmentReports
    WHERE risk_assessment_id = ? AND is_submitted = 1
";
$stmt2 = $conn->prepare($reportSql);
if (!$stmt2) {
    echo json_encode(["success" => false, "message" => "Prepare failed: " . $conn->error]);
    exit;
}
$stmt2->bind_param("i", $risk_assessment_id);
$stmt2->execute();
$reportResult = $stmt2->get_result();

$submittedCount = 0;

while ($row = $reportResult->fetch_assoc()) {
    $uid = $row['user_id'];
    if (isset($assignedUsers[$uid])) {
        $assignedUsers[$uid]['submitted'] = true;
        $assignedUsers[$uid]['report_id'] = $row['report_id'];
        $assignedUsers[$uid]['submitted_at'] = $row['submitted_at'];
        $submittedCount++;
    }
}

// Re-index to flat array
$final = array_values($assignedUsers);
$expectedCount = count($final);

echo json_encode([
    "success" => true,
    "reports" => $final,
    "submitted_count" => $submittedCount,
    "expected_count" => $expectedCount,
]);
