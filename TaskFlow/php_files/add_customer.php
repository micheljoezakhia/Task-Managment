<?php
include_once 'cors.php';
include_once 'db_connection.php';
require_once 'Notifications/notification_helpers.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $data = json_decode(file_get_contents("php://input"), true);

    // -------------------------
    // Get creator info for notifications
    // -------------------------
    $creator_username = $_SERVER['HTTP_X_USERNAME'] ?? "Unknown User";

    // -------------------------
    // Validate required fields
    // -------------------------
    if (!isset($data['name'])) {
        http_response_code(400);
        echo json_encode(["error" => "Missing required field: name"]);
        exit;
    }

    // -------------------------
    // Prepare data with proper escaping
    // -------------------------
    $name = $conn->real_escape_string($data['name']);
    $email = isset($data['email']) ? $conn->real_escape_string($data['email']) : null;
    $phone = isset($data['phone']) ? $conn->real_escape_string($data['phone']) : null;
    $address = isset($data['address']) ? $conn->real_escape_string($data['address']) : null;

    // -------------------------
    // Insert customer
    // -------------------------
    $sql = "INSERT INTO Customers (name, email, phone, address) 
            VALUES ('$name', " . ($email ? "'$email'" : "NULL") . ", " . 
            ($phone ? "'$phone'" : "NULL") . ", " . 
            ($address ? "'$address'" : "NULL") . ")";

    if ($conn->query($sql) === TRUE) {
        $customer_id = $conn->insert_id;

        // ✅ Immediately return success to frontend
        echo json_encode([
            "success" => true,
            "message" => "Customer added successfully",
            "id" => $customer_id
        ]);

        // 🔥 Flush output buffer to send response immediately
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } else {
            // For non-FastCGI environments
            ob_end_flush();
            flush();
        }

        // -------------------------
        // 🔔 SEND NOTIFICATIONS IN BACKGROUND (after response sent)
        // -------------------------
        $notificationCount = notifyCustomerAdded(
            $conn,
            $customer_id,
            $name,
            $creator_username
        );

        error_log("[Customer Created] Customer #$customer_id '$name' - Sent $notificationCount notifications to all active users");

    } else {
        http_response_code(500);
        echo json_encode(["error" => "Error: " . $conn->error]);
    }

    $conn->close();
} else {
    http_response_code(405);
    echo json_encode(["error" => "Only POST method allowed"]);
}
?>