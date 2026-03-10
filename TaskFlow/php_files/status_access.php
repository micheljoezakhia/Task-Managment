<?php
require_once 'cors.php';
require_once 'db_connection.php';

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'list':
        $sql = "SELECT sa.id, sa.status, sa.team_id, t.name as team_name
                FROM StatusAccess sa
                JOIN Teams t ON sa.team_id = t.id
                ORDER BY sa.status, t.name";
        $result = $conn->query($sql);
        $entries = [];
        while ($row = $result->fetch_assoc()) {
            $entries[] = $row;
        }
        echo json_encode($entries);
        break;

    case 'add':
        // Read JSON body
        $input = json_decode(file_get_contents("php://input"), true);
        if (!isset($input['status'], $input['team_id'])) {
            http_response_code(400);
            echo json_encode(["error" => "Missing status or team_id"]);
            exit;
        }
        $status = $conn->real_escape_string($input['status']);
        $team_id = (int)$input['team_id'];

        // Optional: check if the entry already exists
        $checkSql = "SELECT id FROM StatusAccess WHERE status='$status' AND team_id=$team_id";
        $checkResult = $conn->query($checkSql);
        if ($checkResult->num_rows > 0) {
            http_response_code(409);
            echo json_encode(["error" => "Entry already exists"]);
            exit;
        }

        $insertSql = "INSERT INTO StatusAccess (status, team_id) VALUES ('$status', $team_id)";
        if ($conn->query($insertSql) === TRUE) {
            echo json_encode(["success" => true]);
        } else {
            http_response_code(500);
            echo json_encode(["error" => "Insert failed"]);
        }
        break;

    case 'delete':
        $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
        if ($id <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Invalid id"]);
            exit;
        }
        $deleteSql = "DELETE FROM StatusAccess WHERE id=$id";
        if ($conn->query($deleteSql) === TRUE) {
            echo json_encode(["success" => true]);
        } else {
            http_response_code(500);
            echo json_encode(["error" => "Delete failed"]);
        }
        break;

    default:
        http_response_code(400);
        echo json_encode(["error" => "Invalid action"]);
        break;
}

$conn->close();
