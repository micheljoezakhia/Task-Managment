<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

// -------------------------------------
// Helpers
// -------------------------------------
function respond($success, $message = null, $extra = []) {
    echo json_encode(array_merge(
        ['success' => $success, 'message' => $message],
        $extra
    ));
    exit;
}

// -------------------------------------
// Validate input
// -------------------------------------
if (!isset($_POST['action'], $_POST['id'])) {
    respond(false, "Missing action or customer ID");
}

$action = $_POST['action'];
$customerId = (int)$_POST['id'];

if ($customerId <= 0) {
    respond(false, "Invalid customer ID");
}

// -------------------------------------
// DELETE CUSTOMER
// -------------------------------------
if ($action === 'delete') {

    // 🔎 Check foreign key usage
    $check = $conn->prepare("
        SELECT COUNT(*) AS cnt
        FROM Distributions
        WHERE customer_id = ?
    ");
    $check->bind_param("i", $customerId);
    $check->execute();
    $row = $check->get_result()->fetch_assoc();
    $check->close();

    if ($row['cnt'] > 0) {
        respond(
            false,
            "This customer cannot be deleted because it is linked to existing distributions.",
            ['code' => 'CUSTOMER_IN_USE']
        );
    }

    // ✅ Safe delete
    $stmt = $conn->prepare("DELETE FROM Customers WHERE id = ?");
    $stmt->bind_param("i", $customerId);

    if ($stmt->execute()) {
        respond(true, "Customer deleted successfully");
    }

    respond(false, "Failed to delete customer");
}

// -------------------------------------
// UPDATE CUSTOMER
// -------------------------------------
if ($action === 'update') {

    $required = ['name', 'phone', 'address'];
    foreach ($required as $field) {
        if (!isset($_POST[$field])) {
            respond(false, "Missing field: $field");
        }
    }

    $name    = trim($_POST['name']);
    $email   = isset($_POST['email']) ? trim($_POST['email']) : '';
    $phone   = trim($_POST['phone']);
    $address = trim($_POST['address']);

    if ($name === '') {
        respond(false, "Customer name is required");
    }

    // 🔥 NORMALIZE EMAIL (THE KEY FIX)
    if ($email === '' || $email === 'undefined' || $email === 'null') {
        $email = '';
    }

    // ❌ NO EMAIL VALIDATION AT ALL
    // (as requested — zero restrictions)

    $stmt = $conn->prepare("
        UPDATE Customers
        SET name = ?, email = ?, phone = ?, address = ?
        WHERE id = ?
    ");

    $stmt->bind_param(
        "ssssi",
        $name,
        $email,
        $phone,
        $address,
        $customerId
    );

    if ($stmt->execute()) {
        respond(true, "Customer updated successfully");
    }

    respond(false, "Failed to update customer", [
        "db_error" => $stmt->error
    ]);
}

// -------------------------------------
// Invalid action
// -------------------------------------
respond(false, "Invalid action");

$conn->close();
