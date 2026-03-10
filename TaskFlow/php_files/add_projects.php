<?php
include_once 'cors.php';
include_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

header('Content-Type: application/json');

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["status" => "error", "message" => $msg]);
    exit();
}

function json_ok($data = []) {
    echo json_encode(["status" => "success"] + $data);
    exit();
}

function current_user_id(): int {
    // Header-based auth (recommended)
    $uid = intval($_SERVER['HTTP_X_USER_ID'] ?? 0);
    if ($uid > 0) return $uid;

    // Optional fallback if you ever use sessions
    if (session_status() === PHP_SESSION_NONE) @session_start();
    return intval($_SESSION['user_id'] ?? 0);
}

$data = json_decode(file_get_contents("php://input"), true);
if (!is_array($data)) json_error("Invalid JSON payload");

$created_by = current_user_id();
if ($created_by <= 0) json_error("Not authenticated", 401);

// Get creator username for notifications
$creator_username = $_SERVER['HTTP_X_USERNAME'] ?? "Unknown User";

// --------------------
// Parse + validate
// --------------------
$name        = trim((string)($data['name'] ?? ''));
$description = (string)($data['description'] ?? '');
$location    = isset($data['location']) && trim((string)$data['location']) !== '' ? (string)$data['location'] : null;

$start_date  = isset($data['start_date']) ? (string)$data['start_date'] : null;
$end_date    = isset($data['end_date']) ? (string)$data['end_date'] : null;

$teams       = isset($data['teams']) && is_array($data['teams']) ? $data['teams'] : [];

// NEW fields you already added
$status      = isset($data['status']) && trim((string)$data['status']) !== '' ? (string)$data['status'] : 'Pending';
$latitude    = array_key_exists('latitude', $data) && $data['latitude'] !== null && $data['latitude'] !== '' ? (float)$data['latitude'] : null;
$longitude   = array_key_exists('longitude', $data) && $data['longitude'] !== null && $data['longitude'] !== '' ? (float)$data['longitude'] : null;

$customer_id = array_key_exists('customer_id', $data) && $data['customer_id'] !== null && $data['customer_id'] !== ''
    ? (int)$data['customer_id']
    : null;

$isActive = 1;

if ($name === '') json_error("Project name cannot be empty");

// Optional: basic date sanity (don't block if you don't want)
if ($start_date !== null && $start_date !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $start_date)) {
    json_error("start_date must be YYYY-MM-DD");
}
if ($end_date !== null && $end_date !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $end_date)) {
    json_error("end_date must be YYYY-MM-DD");
}

$conn->begin_transaction();

try {
    // --------------------
    // Insert project (prepared)
    // --------------------
    $stmt = $conn->prepare("
        INSERT INTO NewProjects
            (name, description, location, start_date, end_date, isActive, status, Latitude, Longitude, customer_id, created_by)
        VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    if (!$stmt) throw new Exception("Prepare failed (NewProjects): " . $conn->error);

    // Types:
    // name(s), description(s), location(s), start(s), end(s), isActive(i), status(s),
    // latitude(d), longitude(d), customer_id(i), created_by(i)
    $stmt->bind_param(
        "sssssisddii",
        $name,
        $description,
        $location,
        $start_date,
        $end_date,
        $isActive,
        $status,
        $latitude,
        $longitude,
        $customer_id,
        $created_by
    );

    if (!$stmt->execute()) {
        throw new Exception("Project insert failed: " . $stmt->error);
    }

    $project_id = $stmt->insert_id;
    $stmt->close();

    // --------------------
    // Insert ProjectTeams (if any)
    // --------------------
    $assigned_teams = []; // Track successfully assigned teams
    
    if (count($teams) > 0) {
        $stmtTeams = $conn->prepare("INSERT INTO ProjectTeams (project_id, team_id) VALUES (?, ?)");
        if (!$stmtTeams) throw new Exception("Prepare failed (ProjectTeams): " . $conn->error);

        foreach ($teams as $team_id) {
            $team_id = (int)$team_id;
            if ($team_id <= 0) continue;

            $stmtTeams->bind_param("ii", $project_id, $team_id);
            if ($stmtTeams->execute()) {
                $assigned_teams[] = $team_id; // ✅ Track successful assignments
            }
        }
        $stmtTeams->close();
    }

    // --------------------
    // 🔔 SEND NOTIFICATIONS TO ASSIGNED TEAMS
    // --------------------
    $notificationCount = 0;
    if (!empty($assigned_teams)) {
        $notificationCount = notifyProjectAssignment(
            $conn,
            $project_id,
            $name,
            $assigned_teams,
            $creator_username
        );
        
        // Optional: log for debugging
        error_log("[Project Created] Project #$project_id '$name' - Sent $notificationCount notifications to " . count($assigned_teams) . " team(s)");
    }

    $conn->commit();
    json_ok([
        "project_id" => $project_id,
        "notifications_sent" => $notificationCount
    ]);

} catch (Exception $e) {
    $conn->rollback();
    json_error($e->getMessage(), 500);
} finally {
    $conn->close();
}