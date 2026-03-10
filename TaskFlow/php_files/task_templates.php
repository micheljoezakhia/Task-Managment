<?php
require_once 'cors.php';
require_once 'db_connection.php';

$conn = new mysqli($servername, $username, $password, $dbname);
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["error" => "Database connection failed: " . $conn->connect_error]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
case 'GET':
    $sql = "
        SELECT tt.id, tt.name, tt.team_id, t.name AS team_name
        FROM TaskTemplates tt
        LEFT JOIN Teams t ON tt.team_id = t.id
        ORDER BY tt.name ASC
    ";
    $result = $conn->query($sql);

    $templates = [];
    while ($row = $result->fetch_assoc()) {
        $templates[] = $row;
    }

    echo json_encode($templates);
    break;


    case 'POST':
        $data = json_decode(file_get_contents('php://input'), true);
        $name = $data['name'] ?? null;
        $team_id = $data['team_id'] ?? null;

        if (!$name || !$team_id) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing name or team_id']);
            exit;
        }

        $stmt = $conn->prepare("INSERT INTO TaskTemplates (name, team_id) VALUES (?, ?)");
        $stmt->bind_param("si", $name, $team_id);

        if ($stmt->execute()) {
            echo json_encode(['message' => 'TaskTemplate created', 'id' => $stmt->insert_id]);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }

        $stmt->close();
        break;

case 'PUT':
    $data = json_decode(file_get_contents('php://input'), true);
    $id = $data['id'] ?? null;
    $name = $data['name'] ?? null;
    $team_id = $data['team_id'] ?? null;

    if (!$id || !$name || !$team_id) {
        http_response_code(400);
        echo json_encode(['error' => 'Missing id, name or team_id']);
        exit;
    }

    $stmt = $conn->prepare("UPDATE TaskTemplates SET name = ?, team_id = ? WHERE id = ?");
    $stmt->bind_param("sii", $name, $team_id, $id);

    if ($stmt->execute()) {
        // Fetch updated task template with team name
        $stmt2 = $conn->prepare("
            SELECT tt.*, t.name AS team_name 
            FROM TaskTemplates tt
            LEFT JOIN Teams t ON tt.team_id = t.id
            WHERE tt.id = ?
        ");
        $stmt2->bind_param("i", $id);
        $stmt2->execute();
        $result = $stmt2->get_result();
        $updatedTemplate = $result->fetch_assoc();
        $stmt2->close();

        echo json_encode(['message' => 'TaskTemplate updated', 'taskTemplate' => $updatedTemplate]);
    } else {
        http_response_code(500);
        echo json_encode(['error' => $stmt->error]);
    }

    $stmt->close();
    break;

    case 'DELETE':
        if (!isset($_GET['id'])) {
            http_response_code(400);
            echo json_encode(['error' => 'Missing id parameter']);
            exit;
        }

        $id = intval($_GET['id']);
        $stmt = $conn->prepare("DELETE FROM TaskTemplates WHERE id = ?");
        $stmt->bind_param("i", $id);

        if ($stmt->execute()) {
            echo json_encode(['message' => 'TaskTemplate deleted']);
        } else {
            http_response_code(500);
            echo json_encode(['error' => $stmt->error]);
        }

        $stmt->close();
        break;

    default:
        http_response_code(405);
        echo json_encode(['error' => 'Method not allowed']);
        break;
}

$conn->close();
?>
