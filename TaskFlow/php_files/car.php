<?php
include_once 'cors.php';
include_once 'db_connection.php';

header('Content-Type: application/json'); // ensure JSON everywhere

// Handle booking POST
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents("php://input"), true);

    if (
        isset($input['car']) &&
        isset($input['project']) &&
        isset($input['startDate']) &&
        isset($input['endDate']) &&
        isset($input['username'])
    ) {
        $car = $input['car'];
        $project = $input['project'];
        $startDate = $input['startDate'];
        $endDate = $input['endDate'];
        $username = $input['username'];

        date_default_timezone_set('Asia/Beirut');
        $timestamp = (new DateTime())->format('Y-m-d H:i:s');

        $query = "INSERT INTO order_car (timestamp, car_id, start_date, end_date, project, status, username)
                  VALUES (?, (SELECT id FROM cars WHERE name = ?), ?, ?, ?, 0, ?)";

        $stmt = $conn->prepare($query);
        if ($stmt === false) {
            http_response_code(500);
            echo json_encode(["error" => "Prepare failed: " . $conn->error]);
            exit();
        }

        $stmt->bind_param('ssssss', $timestamp, $car, $startDate, $endDate, $project, $username);

        if ($stmt->execute()) {
            echo json_encode([
                "status" => "success",
                "message" => "Booking recorded successfully.",
                "order_id" => $conn->insert_id
            ]);
        } else {
            http_response_code(500);
            echo json_encode(["status" => "error", "message" => $stmt->error]);
        }

        $stmt->close();
        exit();
    } else {
        http_response_code(400);
        echo json_encode(["error" => "Missing required fields."]);
        exit();
    }
}

// Default: GET method → return cars list (INCLUDE vehicle_type)
$query = "SELECT id, name, brand, type, year, number, vehicle_type FROM cars";
$result = $conn->query($query);

if (!$result) {
    http_response_code(500);
    echo json_encode(["error" => "Query failed: " . $conn->error]);
    exit();
}

function normalize_vehicle_type($val) {
    $val = isset($val) ? $val : '';
    $val = strtoupper(trim($val));
    $val = str_replace('_', '-', $val);          // FIVE_SEATER → FIVE-SEATER
    $val = preg_replace('/\s+/', ' ', $val);     // collapse spaces
    return $val;
}

$cars = [];
while ($row = $result->fetch_assoc()) {
    $row['vehicle_type_norm'] = normalize_vehicle_type($row['vehicle_type'] ?? '');
    $cars[] = $row;
}

echo json_encode($cars);
