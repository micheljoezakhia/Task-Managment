<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");

/**
 * car_booking_check.php
 * ---------------------
 * Checks if a car is available for a given date range.
 * 
 * INPUT (POST JSON):
 * {
 *   "car_id": 5,
 *   "startDate": "2025-10-25",
 *   "endDate": "2025-10-28"
 * }
 *
 * RESPONSE:
 * - If available:
 *   { "status": "ok", "message": "Car is available for the selected dates." }
 *
 * - If not available:
 *   {
 *     "status": "unavailable",
 *     "message": "Car is already booked for the selected dates.",
 *     "conflicts": [
 *        { "id": 12, "start_date": "2025-10-25", "end_date": "2025-10-27", "project": "Project A" }
 *     ]
 *   }
 */

try {
    // Read raw input
    $data = json_decode(file_get_contents("php://input"), true);

    // Validate input
    if (
        empty($data['car_id']) ||
        empty($data['startDate']) ||
        empty($data['endDate'])
    ) {
        http_response_code(400);
        echo json_encode([
            "status" => "error",
            "message" => "Missing required fields: car_id, startDate, endDate."
        ]);
        exit();
    }

    $carId = intval($data['car_id']);
    $startDate = $data['startDate'];
    $endDate = $data['endDate'];

    // Basic validation
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate)) {
        http_response_code(400);
        echo json_encode(["status" => "error", "message" => "Invalid date format. Use YYYY-MM-DD."]);
        exit();
    }

    if ($endDate < $startDate) {
        http_response_code(400);
        echo json_encode(["status" => "error", "message" => "End date cannot be before start date."]);
        exit();
    }

    // 1️⃣ Check for overlapping bookings (inclusive)
    // Since start_date and end_date are DATE columns:
    // overlap occurs when: existing.start_date <= new_end AND existing.end_date >= new_start
    $stmt = $conn->prepare("
        SELECT id, start_date, end_date, project, username, status
        FROM order_car
        WHERE car_id = ?
          AND status IN ('Pending', 'Approved', 'In Progress')
          AND start_date <= ?
          AND end_date >= ?
        ORDER BY start_date ASC
    ");
    $stmt->bind_param("iss", $carId, $endDate, $startDate);
    $stmt->execute();
    $result = $stmt->get_result();

    $conflicts = [];
    while ($row = $result->fetch_assoc()) {
        $conflicts[] = [
            "id" => intval($row['id']),
            "start_date" => $row['start_date'],
            "end_date" => $row['end_date'],
            "project" => $row['project'],
            "username" => $row['username'],
            "status" => $row['status']
        ];
    }

    $stmt->close();
    $conn->close();

    // 2️⃣ Return response
    if (count($conflicts) > 0) {
        echo json_encode([
            "status" => "unavailable",
            "message" => "Car is already booked for the selected dates.",
            "conflicts" => $conflicts
        ]);
    } else {
        echo json_encode([
            "status" => "ok",
            "message" => "Car is available for the selected dates."
        ]);
    }
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        "status" => "error",
        "message" => "Server error: " . $e->getMessage()
    ]);
}
