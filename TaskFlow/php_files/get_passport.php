<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Stop here if preflight request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// Get the user ID from query string
$user_id = isset($_GET['user_id']) ? intval($_GET['user_id']) : 0;

if (!$user_id) {
    http_response_code(400);
    echo json_encode(['error' => 'Missing user_id']);
    exit();
}

// Fetch the user's passport including username
$stmt = $conn->prepare("
    SELECT sp.id, sp.user_id, u.username, sp.passport_type, sp.issue_date, sp.expiry_date, sp.authorized_by,
           sp.blood_type, sp.emergency_contact,
           sp.electrical_works, sp.loto, sp.vat, sp.work_at_height, sp.confined_space, sp.lifting_ops, sp.traffic_ops,
           sp.driving_operating, sp.ppe_electrical, sp.hot_work, sp.ppe_mechanical, sp.pressure_systems
    FROM SafetyPassports sp
    JOIN Users u ON sp.user_id = u.id
    WHERE sp.user_id = ?
    ORDER BY sp.id DESC
    LIMIT 1
");
$stmt->bind_param("i", $user_id);
$stmt->execute();
$passport_result = $stmt->get_result();
$passport = $passport_result->fetch_assoc();


// If no passport found
if (!$passport) {
    echo json_encode(['error' => 'No passport found']);
    exit();
}

// Fetch the trainings for this user
$stmt2 = $conn->prepare("
    SELECT t.id, t.name, t.description, ut.date_completed
    FROM UserTrainings ut
    JOIN Trainings t ON ut.training_id = t.id
    WHERE ut.user_id = ?
");
$stmt2->bind_param("i", $user_id);
$stmt2->execute();
$trainings_result = $stmt2->get_result();

$trainings = [];
while ($row = $trainings_result->fetch_assoc()) {
    $trainings[] = $row;
}

// Combine passport and trainings
$passport['trainings'] = $trainings;

// Return JSON
header('Content-Type: application/json');
echo json_encode($passport);

$stmt->close();
$stmt2->close();
$conn->close();
?>
