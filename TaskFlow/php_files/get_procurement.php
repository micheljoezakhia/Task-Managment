<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

$id = (int)($_GET["id"] ?? 0);

if ($id <= 0) {
    echo json_encode(["success" => false, "error" => "Missing id"]);
    exit;
}

/* -------------------------------------------------
   Get procurement header
------------------------------------------------- */
$stmt = $conn->prepare("
    SELECT
        p.*,
        u.username,
        s.id   AS supplier_id,
        s.name AS supplier_name,
        np.id   AS project_id,
        np.name AS project_name
    FROM procurements p
    JOIN Users u ON u.id = p.user_id
    LEFT JOIN Suppliers s ON s.id = p.supplier_id
    LEFT JOIN NewProjects np ON np.id = p.project_id
    WHERE p.id = ?
");
$stmt->bind_param("i", $id);
$stmt->execute();
$result = $stmt->get_result();
$procurement = $result->fetch_assoc();
$stmt->close();

if (!$procurement) {
    echo json_encode(["success" => false, "error" => "Procurement not found"]);
    exit;
}

/* -------------------------------------------------
   Get procurement items (with project per item)
   🔑 ADDED: pr.Acc_Code to SELECT
------------------------------------------------- */
$itemsStmt = $conn->prepare("
    SELECT
        pi.id,
        pi.procurement_id,
        pi.product_id,
        pr.name AS product_name,
        pr.brand,
        pr.Acc_Code,
        
        pi.project_id,
        np.name AS project_name,
        
        pi.ordered_qty,
        pi.received_qty,
        (pi.ordered_qty - pi.received_qty) AS remaining_qty,
        pi.notes
    FROM procurement_items pi
    JOIN Products pr ON pr.id = pi.product_id
    LEFT JOIN NewProjects np ON np.id = pi.project_id
    WHERE pi.procurement_id = ?
    ORDER BY pi.id ASC
");
$itemsStmt->bind_param("i", $id);
$itemsStmt->execute();
$itemsResult = $itemsStmt->get_result();

$items = [];
while ($row = $itemsResult->fetch_assoc()) {
    $items[] = $row;
}
$itemsStmt->close();

/* -------------------------------------------------
   Response
------------------------------------------------- */
echo json_encode([
    "success" => true,
    "procurement" => $procurement,
    "items" => $items
]);