<?php
require_once 'cors.php';
require_once 'db_connection.php';

// Fetch all user trainings (with attachment)
$sql = "
SELECT 
    ut.id, 
    ut.user_id, 
    ut.training_id,
    ut.date_completed, 
    ut.attachment,
    t.name AS training_name, 
    u.username
FROM UserTrainings ut
JOIN Trainings t ON ut.training_id = t.id
JOIN Users u ON ut.user_id = u.id
ORDER BY ut.date_completed DESC
";

$result = $conn->query($sql);

$trainings = [];
while ($row = $result->fetch_assoc()) {
    $trainings[] = $row;
}

echo json_encode(['user_trainings' => $trainings]);
$conn->close();
