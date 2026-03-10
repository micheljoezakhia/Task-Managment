<?php
require_once 'db_connection.php';
require_once 'cors.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed"]);
    exit();
}

$risk_assessment_id = isset($_GET['risk_assessment_id']) ? (int)$_GET['risk_assessment_id'] : 0;

if (!$risk_assessment_id) {
    http_response_code(400);
    echo json_encode(["error" => "Missing or invalid risk_assessment_id"]);
    exit();
}

try {
    $stmt = $conn->prepare("
        SELECT ptw.*, u.username AS issued_by_username
        FROM PTW ptw
        LEFT JOIN Users u ON ptw.issued_by_user_id = u.id
        WHERE ptw.risk_assessment_id = ?
        ORDER BY ptw.created_at DESC
    ");
    $stmt->bind_param("i", $risk_assessment_id);
    $stmt->execute();
    $result = $stmt->get_result();

    $ptws = [];
    while ($row = $result->fetch_assoc()) {
        $ptws[] = $row;
    }

    echo json_encode(["success" => true, "ptws" => $ptws]);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => "Database error: " . $e->getMessage()]);
}
