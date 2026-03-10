<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

function readInput(): array {
    // Supports JSON (application/json) AND classic form-data POST
    $raw = file_get_contents("php://input");
    $json = json_decode($raw, true);
    if (is_array($json)) return $json;
    return $_POST ?? [];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(["success" => false, "error" => "Method not allowed"]);
    exit();
}

$input = readInput();

$product_id = isset($input['product_id']) ? (int)$input['product_id'] : 0;

// Acc_Code is NOT NULL in your schema → enforce integer
$acc_code_raw = $input['acc_code'] ?? null;

// allow string numbers like "123"
if ($acc_code_raw === null || $acc_code_raw === "") {
    http_response_code(400);
    echo json_encode(["success" => false, "error" => "acc_code is required"]);
    exit();
}

if (!is_numeric($acc_code_raw)) {
    http_response_code(400);
    echo json_encode(["success" => false, "error" => "acc_code must be a number"]);
    exit();
}

$acc_code = (int)$acc_code_raw;

if ($product_id <= 0) {
    http_response_code(400);
    echo json_encode(["success" => false, "error" => "product_id is required"]);
    exit();
}

$stmt = $conn->prepare("UPDATE Products SET Acc_Code = ? WHERE id = ?");
if (!$stmt) {
    http_response_code(500);
    echo json_encode(["success" => false, "error" => "Prepare failed"]);
    exit();
}

$stmt->bind_param("ii", $acc_code, $product_id);

if (!$stmt->execute()) {
    $stmt->close();
    $conn->close();
    http_response_code(500);
    echo json_encode(["success" => false, "error" => "Update failed"]);
    exit();
}

$affected = $stmt->affected_rows;

$stmt->close();
$conn->close();

echo json_encode([
    "success" => true,
    "product_id" => $product_id,
    "acc_code" => $acc_code,
    "affected_rows" => $affected
]);
