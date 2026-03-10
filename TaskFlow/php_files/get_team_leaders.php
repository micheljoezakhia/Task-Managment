<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

$teamId = isset($_GET['team_id']) ? (int)$_GET['team_id'] : 0;
if ($teamId <= 0) {
  echo json_encode(["success" => false, "error" => "Invalid team_id"]);
  exit;
}

$sql = "
  SELECT u.id AS user_id, u.username
  FROM UserTeams ut
  JOIN Users u ON u.id = ut.user_id
  WHERE ut.team_id = ? AND ut.is_leader = 1
  ORDER BY u.username
";

$stmt = $conn->prepare($sql);
$stmt->bind_param("i", $teamId);
$stmt->execute();
$res = $stmt->get_result();

$leaders = [];
while ($row = $res->fetch_assoc()) $leaders[] = $row;

echo json_encode(["success" => true, "leaders" => $leaders]);
