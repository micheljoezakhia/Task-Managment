<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
    exit;
}

// --------------------
// Parameters from frontend
// --------------------
$user_id   = isset($_GET['user_id']) ? intval($_GET['user_id']) : 0;
$is_admin  = isset($_GET['is_admin']) && $_GET['is_admin'] === "1";
$userTeams = isset($_GET['teamIds']) ? json_decode($_GET['teamIds'], true) : [];

// --------------------
// Base query
// --------------------
$baseQuery = "
SELECT 
    t.id,
    t.template_id,
    tt.name AS template_name,
    tt.team_id AS team_id,
    tm.name AS team_name,
    t.description,

    np.id AS project_id,
    np.name AS project_name,

    -- ⭐ After Sales detection
    CASE 
        WHEN ast.id IS NOT NULL THEN 1
        ELSE 0
    END AS is_after_sales,

    -- ⭐ Customer name (ONLY when After Sales)
    c.name AS customer_name,

    t.status,
    t.start_date,
    t.due_date,
    t.current_progress_percent,
    t.created_at,

    u.id AS assigned_to_user_id,
    u.username AS assigned_to,

    -- ✅ creator (admin-only display in UI)
    t.created_by_user_id,
    uc.username AS created_by_name

FROM Tasks t
LEFT JOIN TaskTemplates tt ON t.template_id = tt.id
LEFT JOIN Teams tm ON tt.team_id = tm.id
LEFT JOIN NewProjects np ON t.project_id = np.id

LEFT JOIN Users u  ON t.assigned_to_user_id   = u.id
LEFT JOIN Users uc ON t.created_by_user_id    = uc.id

-- ⭐ After Sales joins (authoritative path)
LEFT JOIN AfterSalesTasks ast ON ast.task_id = t.id
LEFT JOIN AfterSales af ON af.id = ast.aftersales_id
LEFT JOIN Customers c ON c.id = af.customer_id

WHERE 1=1
AND NOT EXISTS (
    SELECT 1 FROM Subtasks s WHERE s.task_id = t.id
)
";

// --------------------
// Non-admin permission filtering
// --------------------
$params = [];
$types = '';

if (!$is_admin) {
    if (!empty($userTeams)) {
        $placeholders = implode(',', array_fill(0, count($userTeams), '?'));
        $types = str_repeat('i', count($userTeams) * 2);

        $baseQuery .= "
        AND (
            tt.team_id IN ($placeholders)
            OR tt.team_id IN (
                SELECT can_assign_to_team_id
                FROM TeamAccessMatrix
                WHERE team_id IN ($placeholders)
            )
        )";
        $params = array_merge($userTeams, $userTeams);
    } else {
        // Fallback: user has no team → only see tasks assigned to them
        $baseQuery .= " AND t.assigned_to_user_id = ?";
        $types = 'i';
        $params = [$user_id];
    }
}

$baseQuery .= " ORDER BY t.due_date ASC, t.created_at DESC";

// --------------------
// Prepare & execute
// --------------------
$stmt = $conn->prepare($baseQuery);
if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}

$stmt->execute();
$result = $stmt->get_result();

// --------------------
// Normalize results
// --------------------
$tasks = [];
while ($row = $result->fetch_assoc()) {
    $row['id'] = (int)$row['id'];
    $row['template_id'] = $row['template_id'] !== null ? (int)$row['template_id'] : null;
    $row['team_id'] = $row['team_id'] !== null ? (int)$row['team_id'] : null;
    $row['project_id'] = $row['project_id'] !== null ? (int)$row['project_id'] : null;
    $row['assigned_to_user_id'] = $row['assigned_to_user_id'] !== null ? (int)$row['assigned_to_user_id'] : null;

    // ⭐ Explicit boolean for frontend clarity
    $row['is_after_sales'] = (bool)$row['is_after_sales'];

    $tasks[] = $row;
}

// --------------------
// Return JSON
// --------------------
echo json_encode([
    "success" => true,
    "tasks" => $tasks
]);
exit;
