<?php
include_once 'cors.php';
include_once 'db_connection.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'error' => 'Invalid request method']);
    exit;
}

// Required fields
$requiredFields = [
    'ptw_id',
    'report_date',
    'reported_by_user_id',
    'severity',
    'description',
    'ppe_worn',
    'environment_conditions',
];

foreach ($requiredFields as $field) {
    if (!isset($_POST[$field]) || trim($_POST[$field]) === '') {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => "Missing or empty field: $field"]);
        exit;
    }
}

// Sanitize inputs
$ptw_id = (int) $_POST['ptw_id'];
$report_date = $conn->real_escape_string($_POST['report_date']);
$reported_by_user_id = (int) $_POST['reported_by_user_id'];
$severity = $conn->real_escape_string($_POST['severity']);
$description = $conn->real_escape_string(trim($_POST['description']));
$ppe_worn = $conn->real_escape_string($_POST['ppe_worn']);
$environment_conditions = $conn->real_escape_string($_POST['environment_conditions']);
$assigned_users = isset($_POST['assigned_users']) && is_array($_POST['assigned_users']) ? $_POST['assigned_users'] : [];
$status = 'Submitted'; // default

// Fetch RA, project_id, and task_id from PTW
$stmt = $conn->prepare("
    SELECT ra.id AS ra_id, ra.project_id, ra.task_id
    FROM PTW ptw
    JOIN RiskAssessments ra ON ptw.risk_assessment_id = ra.id
    WHERE ptw.id = ?
    LIMIT 1
");
$stmt->bind_param('i', $ptw_id);
$stmt->execute();
$result = $stmt->get_result();
$ptwData = $result->fetch_assoc();
$stmt->close();

if (!$ptwData) {
    http_response_code(404);
    echo json_encode(['success' => false, 'error' => 'PTW not found or missing linked RiskAssessment']);
    exit;
}

$ra_id = (int)$ptwData['ra_id'];
$project_id = (int)$ptwData['project_id'];
$task_id = (int)$ptwData['task_id'];

// Handle optional photo upload
$photo_path = null;
$uploadDir = __DIR__ . '/uploads/incidents/';
if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);

if (isset($_FILES['photo']) && $_FILES['photo']['error'] === UPLOAD_ERR_OK) {
    $fileTmpPath = $_FILES['photo']['tmp_name'];
    $fileName = basename($_FILES['photo']['name']);
    $fileExt = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));
    $allowedExts = ['jpg','jpeg','png','gif'];

    if (!in_array($fileExt, $allowedExts)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Invalid photo type']);
        exit;
    }

    $newFileName = uniqid('incident_', true) . '.' . $fileExt;
    $destPath = $uploadDir . $newFileName;

    if (!move_uploaded_file($fileTmpPath, $destPath)) {
        http_response_code(500);
        echo json_encode(['success' => false, 'error' => 'Error saving uploaded photo']);
        exit;
    }

    $photo_path = "uploads/incidents/" . $newFileName;
}

// Begin transaction
$conn->begin_transaction();

try {
    // Insert Incident
    $stmt = $conn->prepare("
        INSERT INTO Incidents 
        (ptw_id, ra_id, task_id, project_id, report_date, reported_by_user_id, severity, description, status, photo_path, ppe_worn, environment_conditions)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->bind_param(
        'iiiisissssss',
        $ptw_id,
        $ra_id,
        $task_id,
        $project_id,
        $report_date,
        $reported_by_user_id,
        $severity,
        $description,
        $status,
        $photo_path,
        $ppe_worn,
        $environment_conditions
    );

    if (!$stmt->execute()) throw new Exception('Insert failed: ' . $stmt->error);

    $incident_id = $stmt->insert_id;
    $stmt->close();

    // Insert assigned users
    if (!empty($assigned_users)) {
        $stmtUsers = $conn->prepare("
            INSERT INTO IncidentUsers (incident_id, user_id) VALUES (?, ?)
        ");
        foreach ($assigned_users as $user_id) {
            $user_id = (int)$user_id;
            $stmtUsers->bind_param('ii', $incident_id, $user_id);
            if (!$stmtUsers->execute()) throw new Exception('Failed to assign user: ' . $stmtUsers->error);
        }
        $stmtUsers->close();
    }

    $conn->commit();
    echo json_encode(['success' => true, 'incident_id' => $incident_id]);
} catch (Exception $ex) {
    $conn->rollback();
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $ex->getMessage()]);
}

$conn->close();
?>
