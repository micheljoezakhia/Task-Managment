<?php
require_once '../../cors.php';
require_once '../../db_connection.php';

header("Content-Type: application/json");

try {
    $team_id = isset($_GET['team_id']) ? intval($_GET['team_id']) : null;
    $status_filter = isset($_GET['status']) ? $_GET['status'] : 'all'; 

    $params = [];
    $types = "";
    
    // 1. Status Filter (Applied to Tasks join)
    $statusJoinCondition = "";
    if ($status_filter && $status_filter !== 'all') {
        $statusJoinCondition = "AND t.status = ?";
        $params[] = $status_filter;
        $types .= "s";
    }

    // 2. Team Filter (Applied via UserTeams table)
    $teamCondition = "";
    if ($team_id) {
        $teamCondition = "AND u.id IN (SELECT user_id FROM UserTeams WHERE team_id = ?)";
        $params[] = $team_id;
        $types .= "i";
    }

    // QUERY: Using u.is_active as per your schema
    $workloadQuery = "
        SELECT 
            u.id as user_id,
            u.username,
            COUNT(t.id) as total_tasks,
            SUM(CASE WHEN t.status = 'Not Started' THEN 1 ELSE 0 END) as not_started_count,
            SUM(CASE WHEN t.status = 'In Progress' THEN 1 ELSE 0 END) as in_progress_count,
            SUM(CASE WHEN t.status = 'Completed' THEN 1 ELSE 0 END) as completed_count,
            SUM(CASE WHEN t.due_date < CURDATE() AND t.status != 'Completed' THEN 1 ELSE 0 END) as overdue_count,
            IFNULL(AVG(t.current_progress_percent), 0) as avg_progress,
            COUNT(DISTINCT t.project_id) as projects_count
        FROM Users u
        LEFT JOIN Tasks t ON u.id = t.assigned_to_user_id $statusJoinCondition
        WHERE u.is_active = 1 
            $teamCondition
        GROUP BY u.id, u.username
        HAVING total_tasks > 0
        ORDER BY total_tasks DESC
    ";

    $stmt = $conn->prepare($workloadQuery);
    if (!$stmt) throw new Exception($conn->error);

    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }
    
    $stmt->execute();
    $result = $stmt->get_result();
    
    $userWorkloads = [];
    $totalTasks = 0;
    
    while ($row = $result->fetch_assoc()) {
        $taskCount = (int)$row['total_tasks'];
        $userWorkloads[] = [
            'user_id' => (int)$row['user_id'],
            'username' => $row['username'],
            'total_tasks' => $taskCount,
            'not_started' => (int)$row['not_started_count'],
            'in_progress' => (int)$row['in_progress_count'],
            'completed' => (int)$row['completed_count'],
            'overdue' => (int)$row['overdue_count'],
            'avg_progress' => round((float)$row['avg_progress'], 1),
            'projects_count' => (int)$row['projects_count'],
            'workload_level' => ($taskCount >= 15 ? 'high' : ($taskCount >= 8 ? 'medium' : 'low')),
            'completion_rate' => $taskCount > 0 ? round(((int)$row['completed_count'] / $taskCount) * 100, 1) : 0
        ];
        $totalTasks += $taskCount;
    }

    $totalUsers = count($userWorkloads);
    $avgTasks = $totalUsers > 0 ? round($totalTasks / $totalUsers, 1) : 0;
    
    // Variance/Std Deviation
    $variance = 0;
    foreach ($userWorkloads as $w) { $variance += pow($w['total_tasks'] - $avgTasks, 2); }
    $stdDev = $totalUsers > 0 ? round(sqrt($variance / $totalUsers), 1) : 0;

    $workloadLevels = ['high' => 0, 'medium' => 0, 'low' => 0];
    foreach($userWorkloads as $w) { $workloadLevels[$w['workload_level']]++; }

    echo json_encode([
        'success' => true,
        'data' => [
            'userWorkloads' => $userWorkloads,
            'summary' => [
                'totalUsers' => $totalUsers,
                'totalTasks' => $totalTasks,
                'avgTasksPerUser' => $avgTasks,
                'stdDeviation' => $stdDev,
                'balanceStatus' => ($stdDev > $avgTasks * 0.5 ? 'unbalanced' : ($stdDev > $avgTasks * 0.3 ? 'moderate' : 'balanced')),
                'workloadLevels' => $workloadLevels,
                'mostLoaded' => $userWorkloads[0] ?? null,
                'leastLoaded' => end($userWorkloads) ?: null
            ]
        ]
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
}