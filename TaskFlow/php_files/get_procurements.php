<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

/* =====================================================
   READ FILTERS (all optional)
===================================================== */
$status      = $_GET['status']      ?? null;
$supplierId  = $_GET['supplierId']  ?? null;
$projectId   = $_GET['projectId']   ?? null;
$username    = $_GET['username']    ?? null;
$untilDate   = $_GET['untilDate']   ?? null;

/* =====================================================
   BASE QUERY
===================================================== */
$sql = "
    SELECT
        p.id,
        p.user_id,
        u.username,
        p.supplier_id,
        s.name AS supplier_name,
        p.project_id,
        np.name AS project_name,
        p.expected_date,
        p.status,
        p.created_at,
        
        -- 🔑 Check if any items have their own projects
        EXISTS (
            SELECT 1
            FROM procurement_items pi
            WHERE pi.procurement_id = p.id
            AND pi.project_id IS NOT NULL
        ) AS has_item_projects
    FROM procurements p
    JOIN Users u ON u.id = p.user_id
    LEFT JOIN Suppliers s ON s.id = p.supplier_id
    LEFT JOIN NewProjects np ON np.id = p.project_id
    WHERE 1=1
";

$params = [];
$types  = "";

/* =====================================================
   APPLY FILTERS
===================================================== */

// Status
if ($status !== null && $status !== "") {
    $sql .= " AND p.status = ?";
    $params[] = $status;
    $types .= "s";
}

// Supplier
if ($supplierId !== null && $supplierId !== "") {
    $sql .= " AND p.supplier_id = ?";
    $params[] = (int)$supplierId;
    $types .= "i";
}

// Project - match EITHER procurement-level OR item-level projects
if ($projectId !== null && $projectId !== "") {
    $projectIdInt = (int)$projectId;
    $sql .= " AND (
        p.project_id = ? 
        OR EXISTS (
            SELECT 1 
            FROM procurement_items pi 
            WHERE pi.procurement_id = p.id 
            AND pi.project_id = ?
        )
    )";
    $params[] = $projectIdInt;
    $params[] = $projectIdInt;
    $types .= "ii";
}

// Username (partial match)
if ($username !== null && $username !== "") {
    $sql .= " AND u.username LIKE ?";
    $params[] = "%" . $username . "%";
    $types .= "s";
}

// Expected delivery until date
if ($untilDate !== null && $untilDate !== "") {
    $sql .= " AND p.expected_date <= ?";
    $params[] = $untilDate;
    $types .= "s";
}

/* =====================================================
   ORDERING
===================================================== */
$sql .= " ORDER BY p.id DESC";

/* =====================================================
   EXECUTE QUERY
===================================================== */
$stmt = $conn->prepare($sql);

if ($stmt === false) {
    echo json_encode([
        "success" => false,
        "error" => $conn->error
    ]);
    exit;
}

if (!empty($params)) {
    $stmt->bind_param($types, ...$params);
}

$stmt->execute();
$result = $stmt->get_result();

/* =====================================================
   BUILD RESPONSE
===================================================== */
$procurements = [];
while ($row = $result->fetch_assoc()) {
    $procurements[] = $row;
}

$stmt->close();

/* =====================================================
   OUTPUT
===================================================== */
echo json_encode([
    "success" => true,
    "procurements" => $procurements
]);