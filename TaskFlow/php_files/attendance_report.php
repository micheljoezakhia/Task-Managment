<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

/*
  Expected headers:
  - X-User-Id
  - X-User-Role (admin | team_leader | user)
*/

// ─────────────────────────────────────────────
// 1️⃣ Read & Validate Headers
// ─────────────────────────────────────────────

$userId   = $_SERVER['HTTP_X_USER_ID'] ?? null;
$userRole = $_SERVER['HTTP_X_USER_ROLE'] ?? null;

if (!$userId || !$userRole) {
    http_response_code(401);
    echo json_encode([
        'success' => false,
        'message' => 'Missing authentication headers'
    ]);
    exit;
}

$userId = (int)$userId;

// ─────────────────────────────────────────────
// 2️⃣ Authorization Logic
// ─────────────────────────────────────────────

// HR users allowed to see all records (even if not admin)
$allowedHrUserIds = [41, 38, 112, 115, 117];

$isAdmin = ($userRole === 'admin');
$isHrUser = in_array($userId, $allowedHrUserIds);

$restrictToOwnRecords = (!$isAdmin && !$isHrUser);

// ─────────────────────────────────────────────
// 3️⃣ Optional Filters (Sanitized)
// ─────────────────────────────────────────────

$startDate = $_GET['start_date'] ?? null;
$endDate   = $_GET['end_date'] ?? null;
$filterUserId = $_GET['user_id'] ?? null;

// Basic date validation (YYYY-MM-DD)
function isValidDate($date) {
    return preg_match('/^\d{4}-\d{2}-\d{2}$/', $date);
}

if ($startDate && !isValidDate($startDate)) $startDate = null;
if ($endDate && !isValidDate($endDate)) $endDate = null;

if ($filterUserId) {
    $filterUserId = (int)$filterUserId;
}

// ─────────────────────────────────────────────
// 4️⃣ Build Query
// ─────────────────────────────────────────────

$sql = "
    SELECT
        a.id AS attendance_id,
        a.user_id,
        u.username,
        DATE(a.clock_in) AS work_date,
        a.clock_in,
        a.clock_out,
        a.clock_method,
        l.location_name,

        CASE
            WHEN a.clock_out IS NOT NULL
                THEN TIMESTAMPDIFF(MINUTE, a.clock_in, a.clock_out)
            ELSE NULL
        END AS duration_minutes,

        CASE
            WHEN a.clock_out IS NULL
                AND DATE(a.clock_in) = CURDATE()
                THEN 'in_progress'
            WHEN a.clock_out IS NULL
                AND DATE(a.clock_in) < CURDATE()
                THEN 'incomplete'
            ELSE 'completed'
        END AS status,

        a.clock_in_lat,
        a.clock_in_lng,
        a.clock_in_accuracy_m,
        a.clock_out_lat,
        a.clock_out_lng,
        a.clock_out_accuracy_m,
        a.note

    FROM Attendance a
    INNER JOIN Users u ON u.id = a.user_id
    LEFT JOIN AttendanceLocations l ON l.id = a.location_id
    WHERE 1 = 1
";

$params = [];
$types  = "";

// ─────────────────────────────────────────────
// 5️⃣ Apply Role Restriction
// ─────────────────────────────────────────────

if ($restrictToOwnRecords) {
    $sql .= " AND a.user_id = ?";
    $params[] = $userId;
    $types .= "i";
}

// ─────────────────────────────────────────────
// 6️⃣ Apply Filters
// ─────────────────────────────────────────────

if ($startDate) {
    $sql .= " AND DATE(a.clock_in) >= ?";
    $params[] = $startDate;
    $types .= "s";
}

if ($endDate) {
    $sql .= " AND DATE(a.clock_in) <= ?";
    $params[] = $endDate;
    $types .= "s";
}

if ($filterUserId && !$restrictToOwnRecords) {
    $sql .= " AND a.user_id = ?";
    $params[] = $filterUserId;
    $types .= "i";
}

$sql .= " ORDER BY a.clock_in DESC";

// ─────────────────────────────────────────────
// 7️⃣ Execute Safely
// ─────────────────────────────────────────────

$stmt = $conn->prepare($sql);

if (!$stmt) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Query preparation failed'
    ]);
    exit;
}

if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}

$stmt->execute();
$result = $stmt->get_result();

$data = [];

while ($row = $result->fetch_assoc()) {
    $data[] = $row;
}

// ─────────────────────────────────────────────
// 8️⃣ Response
// ─────────────────────────────────────────────

echo json_encode([
    'success' => true,
    'count'   => count($data),
    'data'    => $data
]);