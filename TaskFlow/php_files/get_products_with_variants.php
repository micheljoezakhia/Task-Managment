<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Optional filters
$brand       = $_POST['brand']       ?? "";
$category    = $_POST['category']    ?? "";
$subcategory = $_POST['subcategory'] ?? "";

// Fetch products (same filters pattern as your existing endpoints)
$sql = "SELECT id, name, brand, category, subcategory, quantity, provisional, Acc_Code, search_aliases
        FROM Products
        WHERE 1=1";
$params = [];
$types  = "";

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

$sql .= " ORDER BY id ASC";

$stmt = $conn->prepare($sql);
if ($params) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

$products = [];
while ($row = $result->fetch_assoc()) {
    $products[(int)$row['id']] = [
        "id"            => (int)$row['id'],
        "name"          => $row['name'],
        "brand"         => $row['brand'],
        "category"      => $row['category'],
        "subcategory"   => $row['subcategory'],
        "quantity"      => isset($row['quantity'])    ? (float)$row['quantity']    : 0.0,
        "provisional"   => isset($row['provisional']) ? (float)$row['provisional'] : 0.0,
        "acc_code"      => isset($row['Acc_Code'])    ? (int)$row['Acc_Code']      : null,
        "search_aliases"=> $row['search_aliases'] ?? null,
        "variants"      => []   // will be populated below
    ];
}
$stmt->close();

// Fetch all variants for the returned products in one query
if (!empty($products)) {
    $product_ids    = array_keys($products);
    $placeholders   = implode(',', array_fill(0, count($product_ids), '?'));
    $types_v        = str_repeat('i', count($product_ids));

    $sql_v = "SELECT id, product_id, variant_name, variant_value
              FROM Product_Variants
              WHERE product_id IN ($placeholders)
              ORDER BY id ASC";

    $stmt_v = $conn->prepare($sql_v);
    $stmt_v->bind_param($types_v, ...$product_ids);
    $stmt_v->execute();
    $result_v = $stmt_v->get_result();

    while ($row = $result_v->fetch_assoc()) {
        $pid = (int)$row['product_id'];
        $products[$pid]['variants'][] = [
            "id"            => (int)$row['id'],
            "variant_name"  => $row['variant_name'],
            "variant_value" => $row['variant_value']
        ];
    }
    $stmt_v->close();
}

$conn->close();

// Return as flat array (reset keys)
echo json_encode(array_values($products));
?>