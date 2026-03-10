<?php
require_once '../../cors.php';
require_once '../../db_connection.php';

header("Content-Type: application/json");

try {
    // Get parameters
    $timeframe = isset($_GET['timeframe']) ? $_GET['timeframe'] : 'weekly';
    $year = isset($_GET['year']) ? intval($_GET['year']) : date('Y');
    $week = isset($_GET['week']) ? intval($_GET['week']) : null;
    $day = isset($_GET['day']) ? intval($_GET['day']) : null;
    $month = isset($_GET['month']) ? intval($_GET['month']) : null;
    $team_id = isset($_GET['team_id']) ? intval($_GET['team_id']) : null;
    $user_id = isset($_GET['user_id']) ? intval($_GET['user_id']) : null;
    
    // Validate timeframe
    $validTimeframes = ['daily', 'weekly', 'monthly', 'yearly'];
    if (!in_array($timeframe, $validTimeframes)) {
        $timeframe = 'weekly';
    }

    // Build date filter based on timeframe and specific selections
    $dateCondition = '';
    $dateParams = [];
    $paramTypes = '';
    
    if ($timeframe === 'daily') {
        if ($year && $month) {
            // Show all days in the selected month
            $dateCondition = "AND YEAR(updated_at) = ? AND MONTH(updated_at) = ?";
            $dateParams[] = $year;
            $dateParams[] = $month;
            $paramTypes .= 'ii';
        } elseif ($year) {
            // Show all days in the selected year
            $dateCondition = "AND YEAR(updated_at) = ?";
            $dateParams[] = $year;
            $paramTypes .= 'i';
        } else {
            // Default: last 30 days
            $dateCondition = "AND updated_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)";
        }
        $dateFormat = '%Y-%m-%d';
        $groupBy = 'DATE(updated_at)';
        
    } elseif ($timeframe === 'weekly') {
        if ($year) {
            // Show all weeks in the selected year
            $dateCondition = "AND YEAR(updated_at) = ?";
            $dateParams[] = $year;
            $paramTypes .= 'i';
        } else {
            // Default: last 12 weeks
            $dateCondition = "AND updated_at >= DATE_SUB(CURDATE(), INTERVAL 90 DAY)";
        }
        $dateFormat = '%Y-W%u';
        $groupBy = 'YEARWEEK(updated_at, 1)';
        
    } elseif ($timeframe === 'monthly') {
        if ($year) {
            // Show all months in the selected year
            $dateCondition = "AND YEAR(updated_at) = ?";
            $dateParams[] = $year;
            $paramTypes .= 'i';
        } else {
            // Default: last 12 months
            $dateCondition = "AND updated_at >= DATE_SUB(CURDATE(), INTERVAL 365 DAY)";
        }
        $dateFormat = '%Y-%m';
        $groupBy = 'DATE_FORMAT(updated_at, "%Y-%m")';
        
    } else { // yearly
        // Show all available years
        $dateCondition = "";
        $dateFormat = '%Y';
        $groupBy = 'YEAR(updated_at)';
    }

    // Build team/user filter
    $teamUserCondition = '';
    $teamUserParams = [];
    $teamUserParamTypes = '';
    
    if ($user_id) {
        $teamUserCondition = "AND assigned_to_user_id = ?";
        $teamUserParams[] = $user_id;
        $teamUserParamTypes .= 'i';
    } elseif ($team_id) {
        // Filter by team: tasks assigned to users in this team
        $teamUserCondition = "AND assigned_to_user_id IN (
            SELECT user_id FROM UserTeams WHERE team_id = ?
        )";
        $teamUserParams[] = $team_id;
        $teamUserParamTypes .= 'i';
    }

    // Combine all parameters
    $allParams = array_merge($dateParams, $teamUserParams);
    $allParamTypes = $paramTypes . $teamUserParamTypes;

    // Get completion trends
    $query = "
        SELECT 
            DATE_FORMAT(updated_at, '$dateFormat') as period,
            COUNT(*) as completed_count
        FROM Tasks
        WHERE status = 'Completed'
            $dateCondition
            $teamUserCondition
        GROUP BY $groupBy
        ORDER BY updated_at ASC
    ";

    $stmt = $conn->prepare($query);
    
    if (!empty($allParams)) {
        $bindParams = [$allParamTypes];
        foreach ($allParams as &$param) {
            $bindParams[] = &$param;
        }
        call_user_func_array([$stmt, 'bind_param'], $bindParams);
    }
    
    $stmt->execute();
    $result = $stmt->get_result();
    
    $completionData = [];
    while ($row = $result->fetch_assoc()) {
        $completionData[] = [
            'period' => $row['period'],
            'completed' => (int)$row['completed_count']
        ];
    }
    $stmt->close();

    // Get all task status changes over time
    $allStatusQuery = "
        SELECT 
            DATE_FORMAT(updated_at, '$dateFormat') as period,
            status,
            COUNT(*) as count
        FROM Tasks
        WHERE 1=1
            $dateCondition
            $teamUserCondition
        GROUP BY $groupBy, status
        ORDER BY updated_at ASC
    ";

    $allStmt = $conn->prepare($allStatusQuery);
    
    if (!empty($allParams)) {
        $bindParams = [$allParamTypes];
        foreach ($allParams as &$param) {
            $bindParams[] = &$param;
        }
        call_user_func_array([$allStmt, 'bind_param'], $bindParams);
    }
    
    $allStmt->execute();
    $allResult = $allStmt->get_result();
    
    $statusTrends = [];
    while ($row = $allResult->fetch_assoc()) {
        $period = $row['period'];
        if (!isset($statusTrends[$period])) {
            $statusTrends[$period] = [
                'period' => $period,
                'Not Started' => 0,
                'In Progress' => 0,
                'Completed' => 0
            ];
        }
        $statusTrends[$period][$row['status']] = (int)$row['count'];
    }
    $allStmt->close();

    $statusTrendsArray = array_values($statusTrends);

    // Calculate summary statistics
    $totalCompleted = 0;
    $avgCompletionRate = 0;
    
    if (!empty($completionData)) {
        $totalCompleted = array_sum(array_column($completionData, 'completed'));
        $avgCompletionRate = round($totalCompleted / count($completionData), 1);
    }

    // Get peak completion period
    $peakPeriod = null;
    $peakCount = 0;
    foreach ($completionData as $data) {
        if ($data['completed'] > $peakCount) {
            $peakCount = $data['completed'];
            $peakPeriod = $data['period'];
        }
    }

    // Calculate trend direction (last 2 periods)
    $trendDirection = 'stable';
    if (count($completionData) >= 2) {
        $lastTwo = array_slice($completionData, -2);
        if ($lastTwo[1]['completed'] > $lastTwo[0]['completed']) {
            $trendDirection = 'up';
        } elseif ($lastTwo[1]['completed'] < $lastTwo[0]['completed']) {
            $trendDirection = 'down';
        }
    }

    echo json_encode([
        'success' => true,
        'data' => [
            'timeframe' => $timeframe,
            'year' => $year,
            'filters' => [
                'team_id' => $team_id,
                'user_id' => $user_id
            ],
            'completionTrends' => $completionData,
            'statusTrends' => $statusTrendsArray,
            'summary' => [
                'totalCompleted' => $totalCompleted,
                'avgPerPeriod' => $avgCompletionRate,
                'peakPeriod' => $peakPeriod,
                'peakCount' => $peakCount,
                'trendDirection' => $trendDirection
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