<?php
require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json');

try {
    $customer_id = $_GET['customer_id'] ?? null;
    $status = $_GET['status'] ?? null;
    $start_date = $_GET['start_date'] ?? null;
    $end_date = $_GET['end_date'] ?? null;

    $query = "
        SELECT 
            d.id,
            d.customer_id,
            c.name AS customer_name,
            d.description,
            d.order_date,
            d.status,
            d.accounting_status,        -- ✅ NEW
            d.attachment_path,          -- ✅ NEW
            d.created_by_user_id,
            d.total_amount,
            d.created_at,
            d.updated_at,
            COALESCE(
                CONCAT('[', GROUP_CONCAT(
                    JSON_OBJECT(
                        'product_id', pd.product_id,
                        'product_name', p.name,
                        'quantity', pd.quantity
                    )
                ), ']'),
                '[]'
            ) AS products
        FROM Distributions d
        LEFT JOIN Customers c ON d.customer_id = c.id
        LEFT JOIN ProductDistributions pd ON pd.distribution_id = d.id
        LEFT JOIN Products p ON p.id = pd.product_id
        WHERE 1=1
    ";

    $params = [];
    $types = "";

    if ($customer_id) {
        $query .= " AND d.customer_id = ?";
        $types .= "i";
        $params[] = $customer_id;
    }
    if ($status) {
        $query .= " AND d.status = ?";
        $types .= "s";
        $params[] = $status;
    }
    if ($start_date) {
        $query .= " AND d.order_date >= ?";
        $types .= "s";
        $params[] = $start_date;
    }
    if ($end_date) {
        $query .= " AND d.order_date <= ?";
        $types .= "s";
        $params[] = $end_date;
    }

    $query .= " GROUP BY d.id ORDER BY d.order_date DESC";

    $stmt = $conn->prepare($query);
    if ($types) {
        $stmt->bind_param($types, ...$params);
    }
    $stmt->execute();
    $result = $stmt->get_result();

    $distributions = [];
    while ($row = $result->fetch_assoc()) {
        $row['products'] = json_decode($row['products'], true);
        $distributions[] = $row;
    }

    echo json_encode([
        "success" => true,
        "distributions" => $distributions
    ]);

} catch (Exception $e) {
    echo json_encode([
        "success" => false,
        "message" => $e->getMessage()
    ]);
}
