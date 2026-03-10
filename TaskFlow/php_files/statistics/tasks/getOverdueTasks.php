<?php
require_once '../../cors.php';
require_once '../../db_connection.php';

header("Content-Type: application/json");

try {
    // Get filter parameters
    $team_id = isset($_GET['team_id']) ? intval($_GET['team_id']) : null;
    $user_id = isset($_GET['user_id']) ? intval($_GET['user_id']) : null;
    $severity = isset($_GET['severity']) ? $_GET['severity'] : null; // 'critical', 'high', 'medium', 'all'
    
    // Build team/user filter
    $teamUserCondition = '';
    $teamUserParams = [];
    $teamUserParamTypes = '';
    
    if ($user_id) {
        $teamUserCondition = "AND assigned_to_user_id = ?";
        $teamUserParams[] = $user_id;
        $teamUserParamTypes .= 'i';
    } elseif ($team_id) {
        $teamUserCondition = "AND assigned_to_user_id IN (
            SELECT user_id FROM UserTeams WHERE team_id = ?
        )";
        $teamUserParams[] = $team_id;
        $teamUserParamTypes .= 'i';
    }

    // Get overdue tasks with severity calculation
    $overdueQuery = "
        SELECT 
            id,
            title,
            due_date,
            assigned_to_user_id,
            project_id,
            status,
            DATEDIFF(CURDATE(), due_date) as days_overdue,
            CASE 
                WHEN DATEDIFF(CURDATE(), due_date) >= 30 THEN 'critical'
                WHEN DATEDIFF(CURDATE(), due_date) >= 7 THEN 'high'
                WHEN DATEDIFF(CURDATE(), due_date) >= 1 THEN 'medium'
                ELSE 'none'
            END as severity
        FROM Tasks
        WHERE due_date < CURDATE()
            AND status != 'Completed'
            $teamUserCondition
        ORDER BY days_overdue DESC
    ";

    $stmt = $conn->prepare($overdueQuery);
    
    if (!empty($teamUserParams)) {
        $bindParams = [$teamUserParamTypes];
        foreach ($teamUserParams as &$param) {
            $bindParams[] = &$param;
        }
        call_user_func_array([$stmt, 'bind_param'], $bindParams);
    }
    
    $stmt->execute();
    $result = $stmt->get_result();
    
    $overdueTasks = [];
    $severityCounts = [
        'critical' => 0,  // 30+ days
        'high' => 0,      // 7-29 days
        'medium' => 0     // 1-6 days
    ];
    
    while ($row = $result->fetch_assoc()) {
        $task = [
            'id' => (int)$row['id'],
            'title' => $row['title'],
            'due_date' => $row['due_date'],
            'assigned_to_user_id' => $row['assigned_to_user_id'] ? (int)$row['assigned_to_user_id'] : null,
            'project_id' => (int)$row['project_id'],
            'status' => $row['status'],
            'days_overdue' => (int)$row['days_overdue'],
            'severity' => $row['severity']
        ];
        
        // Count by severity
        if (isset($severityCounts[$row['severity']])) {
            $severityCounts[$row['severity']]++;
        }
        
        // Filter by severity if specified
        if ($severity && $severity !== 'all' && $row['severity'] !== $severity) {
            continue;
        }
        
        $overdueTasks[] = $task;
    }
    $stmt->close();

    // Get overdue by user (top 5)
    $userQuery = "
        SELECT 
            u.id,
            u.username,
            COUNT(t.id) as overdue_count,
            AVG(DATEDIFF(CURDATE(), t.due_date)) as avg_days_overdue
        FROM Users u
        INNER JOIN Tasks t ON u.id = t.assigned_to_user_id
        WHERE t.due_date < CURDATE()
            AND t.status != 'Completed'
            $teamUserCondition
        GROUP BY u.id, u.username
        ORDER BY overdue_count DESC
        LIMIT 5
    ";

    $userStmt = $conn->prepare($userQuery);
    
    if (!empty($teamUserParams)) {
        $bindParams = [$teamUserParamTypes];
        foreach ($teamUserParams as &$param) {
            $bindParams[] = &$param;
        }
        call_user_func_array([$userStmt, 'bind_param'], $bindParams);
    }
    
    $userStmt->execute();
    $userResult = $userStmt->get_result();
    
    $overdueByUser = [];
    while ($row = $userResult->fetch_assoc()) {
        $overdueByUser[] = [
            'user_id' => (int)$row['id'],
            'username' => $row['username'],
            'overdue_count' => (int)$row['overdue_count'],
            'avg_days_overdue' => round((float)$row['avg_days_overdue'], 1)
        ];
    }
    $userStmt->close();

    // Get overdue by project (top 5)
    $projectQuery = "
        SELECT 
            p.id,
            p.name,
            COUNT(t.id) as overdue_count,
            AVG(DATEDIFF(CURDATE(), t.due_date)) as avg_days_overdue
        FROM NewProjects p
        INNER JOIN Tasks t ON p.id = t.project_id
        WHERE t.due_date < CURDATE()
            AND t.status != 'Completed'
            $teamUserCondition
        GROUP BY p.id, p.name
        ORDER BY overdue_count DESC
        LIMIT 5
    ";

    $projectStmt = $conn->prepare($projectQuery);
    
    if (!empty($teamUserParams)) {
        $bindParams = [$teamUserParamTypes];
        foreach ($teamUserParams as &$param) {
            $bindParams[] = &$param;
        }
        call_user_func_array([$projectStmt, 'bind_param'], $bindParams);
    }
    
    $projectStmt->execute();
    $projectResult = $projectStmt->get_result();
    
    $overdueByProject = [];
    while ($row = $projectResult->fetch_assoc()) {
        $overdueByProject[] = [
            'project_id' => (int)$row['id'],
            'project_name' => $row['name'],
            'overdue_count' => (int)$row['overdue_count'],
            'avg_days_overdue' => round((float)$row['avg_days_overdue'], 1)
        ];
    }
    $projectStmt->close();

    // Calculate summary metrics
    $totalOverdue = count($overdueTasks);
    $avgDaysOverdue = 0;
    $maxDaysOverdue = 0;
    
    if ($totalOverdue > 0) {
        $totalDays = array_sum(array_column($overdueTasks, 'days_overdue'));
        $avgDaysOverdue = round($totalDays / $totalOverdue, 1);
        $maxDaysOverdue = max(array_column($overdueTasks, 'days_overdue'));
    }

    // Calculate trend (compare last 7 days to previous 7 days)
    $trendQuery = "
        SELECT 
            CASE 
                WHEN due_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) THEN 'recent'
                WHEN due_date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY) THEN 'previous'
                ELSE 'older'
            END as period,
            COUNT(*) as count
        FROM Tasks
        WHERE due_date < CURDATE()
            AND status != 'Completed'
            $teamUserCondition
        GROUP BY period
    ";

    $trendStmt = $conn->prepare($trendQuery);
    
    if (!empty($teamUserParams)) {
        $bindParams = [$teamUserParamTypes];
        foreach ($teamUserParams as &$param) {
            $bindParams[] = &$param;
        }
        call_user_func_array([$trendStmt, 'bind_param'], $bindParams);
    }
    
    $trendStmt->execute();
    $trendResult = $trendStmt->get_result();
    
    $trendData = ['recent' => 0, 'previous' => 0];
    while ($row = $trendResult->fetch_assoc()) {
        if ($row['period'] === 'recent' || $row['period'] === 'previous') {
            $trendData[$row['period']] = (int)$row['count'];
        }
    }
    $trendStmt->close();

    $trendDirection = 'stable';
    if ($trendData['recent'] > $trendData['previous']) {
        $trendDirection = 'worsening'; // More tasks became overdue recently
    } elseif ($trendData['recent'] < $trendData['previous']) {
        $trendDirection = 'improving'; // Fewer new overdue tasks
    }

    echo json_encode([
        'success' => true,
        'data' => [
            'summary' => [
                'totalOverdue' => $totalOverdue,
                'avgDaysOverdue' => $avgDaysOverdue,
                'maxDaysOverdue' => $maxDaysOverdue,
                'trendDirection' => $trendDirection,
                'severityCounts' => $severityCounts
            ],
            'overdueTasks' => $overdueTasks,
            'overdueByUser' => $overdueByUser,
            'overdueByProject' => $overdueByProject,
            'filters' => [
                'team_id' => $team_id,
                'user_id' => $user_id,
                'severity' => $severity
            ]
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