<?php
require_once 'cors.php';
require_once 'db_connection.php';

$sql = "
SELECT 
    sp.id,
    sp.user_id, 
    u.username,
    sp.passport_type,
    sp.issue_date,
    sp.expiry_date,
    sp.authorized_by,
    sp.blood_type,
    sp.electrical_works,
    sp.loto,
    sp.vat,
    sp.work_at_height,
    sp.confined_space,
    sp.lifting_ops,
    sp.traffic_ops,
    sp.driving_operating,
    sp.ppe_electrical,
    sp.hot_work,
    sp.ppe_mechanical,
    sp.pressure_systems,
    sp.emergency_contact,
    sp.created_at,
    sp.updated_at
FROM SafetyPassports sp
JOIN Users u ON sp.user_id = u.id
ORDER BY u.username ASC;
";

$result = $conn->query($sql);
$passports = [];

while ($row = $result->fetch_assoc()) {
    $passports[] = $row;
}

echo json_encode(["success" => true, "passports" => $passports]);
?>
