<?php
require_once 'cors.php';
require_once 'db_connection.php';

try {
    $input = json_decode(file_get_contents("php://input"), true);
    $projectId = intval($input['project_id'] ?? 0);

    if (!$projectId) {
        throw new Exception("project_id is required");
    }

    $sql = "
        SELECT 
            p.id,
            p.name,
            p.description,
            p.location,
            p.Latitude,
            p.Longitude,
            p.start_date,
            p.end_date,
            p.status,
            p.isActive,
            p.general_plan_attachment,
            p.created_at,

            c.name  AS customer_name,
            c.phone AS customer_phone,
            c.address AS customer_address,

            u.username AS created_by_name

        FROM NewProjects p
        LEFT JOIN Customers c ON p.customer_id = c.id
        LEFT JOIN Users u ON p.created_by = u.id
        WHERE p.id = ?
        LIMIT 1
    ";

    $stmt = $conn->prepare($sql);
    $stmt->bind_param("i", $projectId);
    $stmt->execute();

    $result = $stmt->get_result();
    $project = $result->fetch_assoc();

    if (!$project) {
        throw new Exception("Project not found");
    }

    echo json_encode([
        "success" => true,
        "project" => $project
    ]);

} catch (Exception $e) {
    http_response_code(400);
    echo json_encode([
        "success" => false,
        "error" => $e->getMessage()
    ]);
}
