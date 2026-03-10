<?php
require_once '../../cors.php';
require_once '../../db_connection.php';

header("Content-Type: application/json");

try {
    // Get status distribution
    $query = "
        SELECT 
            status,
            COUNT(*) as count
        FROM Tasks
        GROUP BY status
        ORDER BY FIELD(status, 'Not Started', 'In Progress', 'Completed')
    ";

    $stmt = $conn->prepare($query);
    $stmt->execute();
    $result = $stmt->get_result();
    
    $statusBreakdown = [];
    while ($row = $result->fetch_assoc()) {
        $statusBreakdown[] = [
            'status' => $row['status'],
            'count' => (int)$row['count']
        ];
    }
    $stmt->close();

    // Get total count
    $totalQuery = "SELECT COUNT(*) as total FROM Tasks";
    $totalStmt = $conn->prepare($totalQuery);
    $totalStmt->execute();
    $totalResult = $totalStmt->get_result();
    $totalRow = $totalResult->fetch_assoc();
    $totalStmt->close();

    // Ensure all statuses are represented (even if count is 0)
    $allStatuses = ['Not Started', 'In Progress', 'Completed'];
    $statusMap = [];
    
    foreach ($statusBreakdown as $row) {
        $statusMap[$row['status']] = $row['count'];
    }

    $completeBreakdown = [];
    foreach ($allStatuses as $status) {
        $completeBreakdown[] = [
            'status' => $status,
            'count' => isset($statusMap[$status]) ? $statusMap[$status] : 0
        ];
    }

    echo json_encode([
        'success' => true,
        'data' => [
            'statusBreakdown' => $completeBreakdown,
            'total' => (int)$totalRow['total']
        ]
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'error' => 'Error: ' . $e->getMessage()
    ]);
}

$conn->close();
?>