<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Retrieve POST parameters safely (optional filters)
$brand = $_POST['brand'] ?? "";
$category = $_POST['category'] ?? "";
$subcategory = $_POST['subcategory'] ?? "";

// Base SQL query - ✅ NOW INCLUDING search_aliases
$sql = "SELECT id, name, brand, category, subcategory, quantity, provisional, Acc_Code, search_aliases FROM Products WHERE 1=1";
$params = [];
$types = "";

// Add filters only if parameters provided
if ($brand !== "") {
    $sql .= " AND brand = ?";
    $params[] = $brand;
    $types .= "s";
}
if ($category !== "") {
    $sql .= " AND category = ?";
    $params[] = $category;
    $types .= "s";
}
if ($subcategory !== "") {
    $sql .= " AND subcategory = ?";
    $params[] = $subcategory;
    $types .= "s";
}

// Prepare and execute statement
$stmt = $conn->prepare($sql);
if ($params) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

$products = [];
while ($row = $result->fetch_assoc()) {
    $products[] = [
        "id" => (int)$row['id'],
        "name" => $row['name'],
        "brand" => $row['brand'],
        "category" => $row['category'],
        "subcategory" => $row['subcategory'],
        "quantity" => isset($row['quantity']) ? (float)$row['quantity'] : 0.0,
        "provisional" => isset($row['provisional']) ? (float)$row['provisional'] : 0.0,
        "acc_code" => isset($row['Acc_Code']) ? (int)$row['Acc_Code'] : null,
        "search_aliases" => $row['search_aliases'] ?? null  // ✅ NEW FIELD
    ];
}

$stmt->close();
$conn->close();

// Return JSON array of product objects
echo json_encode($products);
?>