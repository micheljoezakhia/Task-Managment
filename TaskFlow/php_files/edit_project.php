<?php
require_once 'cors.php';
require_once 'db_connection.php';
header('Content-Type: application/json');

// Must be multipart/form-data
$id = isset($_POST['id']) ? intval($_POST['id']) : 0;
if ($id <= 0) {
    echo json_encode(["success" => false, "message" => "Invalid project id"]);
    exit;
}

// Gather fields (raw); we will bind later
$name        = $_POST['name'] ?? '';
$description = $_POST['description'] ?? '';
$location    = $_POST['location'] ?? '';
$start_date    = $_POST['start_date'] ?? null;
$end_date    = $_POST['end_date'] ?? null;
$Latitude    = $_POST['Latitude'] ?? null;
$Longitude   = $_POST['Longitude'] ?? null;
$isActive = null;
if (isset($_POST['isActive'])) {
    $isActive = ($_POST['isActive'] === "1" || $_POST['isActive'] === 1) ? 1 : 0;
}

// status allowlist
$allowed_statuses = ["Pending", "Negotiations", "Won", "Completed", "Lost"];
$status = $_POST['status'] ?? null;
if ($status !== null && !in_array($status, $allowed_statuses, true)) {
    echo json_encode(["success" => false, "message" => "Invalid status"]);
    exit;
}

// Resolve customer_id from customer_name (optional)
$customer_id = null;
if (!empty($_POST['customer_name'])) {
    $customer_name = $_POST['customer_name'];
    $stmt = $conn->prepare("SELECT id FROM Customers WHERE name = ? LIMIT 1");
    $stmt->bind_param("s", $customer_name);
    $stmt->execute();
    $stmt->bind_result($found_id);
    if ($stmt->fetch()) $customer_id = (int)$found_id;
    $stmt->close();
}

// Handle file upload (optional)
$new_attachment = null;
if (!empty($_FILES['general_plan_attachment']) && $_FILES['general_plan_attachment']['error'] === UPLOAD_ERR_OK) {
    $uploadDir = __DIR__ . '/uploads/general_plans/';
    if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);

    $original  = basename($_FILES['general_plan_attachment']['name']);
    $fileName  = time() . '_' . preg_replace('/[^A-Za-z0-9._-]/', '_', $original);
    $fileTmp   = $_FILES['general_plan_attachment']['tmp_name'];
    $filePath  = $uploadDir . $fileName;

    if (!move_uploaded_file($fileTmp, $filePath)) {
        echo json_encode(["success" => false, "message" => "Failed to upload file"]);
        exit;
    }
    // store relative path
    $new_attachment = 'uploads/general_plans/' . $fileName;
}

// Build dynamic SQL
$sets = [
    "name = ?",
    "description = ?",
    "location = ?",
    "start_date = ?",
    "end_date = ?",
    "Latitude = ?",
    "Longitude = ?",
    "customer_id = ?",
    "status = ?"         // always bind; pass NULL to keep default or set explicitly
];
if ($isActive !== null) {
    $sets[] = "isActive = ?";
}
if ($new_attachment !== null) {
    $sets[] = "general_plan_attachment = ?";
}

$sql = "UPDATE NewProjects SET " . implode(", ", $sets) . " WHERE id = ?";
$stmt = $conn->prepare($sql);

// 8 base fields: s s s s s s i s
$types = "sssssssis";
$params = [
    $name ?: null,
    $description ?: null,
    $location ?: null,
    $start_date ?: null,
    $end_date ?: null,
    $Latitude !== "" ? $Latitude : null,
    $Longitude !== "" ? $Longitude : null,
    $customer_id, 
    $status
];
if ($isActive !== null) {
    $types .= "i";
    $params[] = $isActive;
}
if ($new_attachment !== null) {
    $types .= "s";
    $params[] = $new_attachment;
}

// append id
$types .= "i";
$params[] = $id;

$stmt->bind_param($types, ...$params);


if ($stmt->execute()) {
    echo json_encode(["success" => true, "message" => "Project updated"]);
} else {
    echo json_encode(["success" => false, "message" => $stmt->error]);
}

$stmt->close();
$conn->close();
