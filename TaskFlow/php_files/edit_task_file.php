<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json");
error_reporting(E_ERROR | E_PARSE);
ini_set('display_errors', '0');

function json_ok($d = [])         { echo json_encode(["success" => true]  + $d); exit; }
function json_error($m, $c = 400) { http_response_code($c); echo json_encode(["success" => false, "message" => $m]); exit; }

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

// ── Auth ──────────────────────────────────────────────────────────────────────
$userId  = (int)($_SERVER['HTTP_X_USER_ID']   ?? 0);
$role    = strtolower(trim($_SERVER['HTTP_X_USER_ROLE'] ?? ''));
$isAdmin = ($role === 'admin');
if ($userId <= 0) json_error("Unauthorized", 401);

/* ==========================
   DELETE
========================== */
if ($_SERVER['REQUEST_METHOD'] === 'DELETE') {
    // Support id from query string (?id=X) — most reliable for DELETE
    $id = (int)($_GET['id'] ?? 0);

    // Also accept JSON body: { "id": X }
    if ($id <= 0) {
        $body = json_decode(file_get_contents('php://input'), true);
        $id   = (int)($body['id'] ?? 0);
    }

    if ($id <= 0) json_error("Missing id");

    $stmt = $conn->prepare("SELECT filepath, uploaded_by FROM TaskFiles WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row)                                               json_error("File not found", 404);
    if (!$isAdmin && (int)$row['uploaded_by'] !== $userId)  json_error("Forbidden", 403);

    $stmt = $conn->prepare("DELETE FROM TaskFiles WHERE id = ?");
    $stmt->bind_param("i", $id);
    $ok = $stmt->execute();
    $stmt->close();

    // Remove physical file
    if ($ok && !empty($row['filepath'])) {
          $absPath = dirname(__DIR__) . '/' . $row['filepath'];
        if (is_file($absPath)) @unlink($absPath);
    }

    json_ok(["message" => "File deleted", "deleted_id" => $id]);
}

/* ==========================
   RENAME
========================== */
if ($_SERVER['REQUEST_METHOD'] === 'PUT') {
    $data        = json_decode(file_get_contents('php://input'), true) ?? [];
    $id          = (int)($data['id']       ?? 0);
    $newFilename = trim($data['filename']  ?? '');

    if ($id <= 0)          json_error("Missing id");
    if ($newFilename === '') json_error("Missing filename");
    if (strlen($newFilename) > 255) json_error("Filename too long");

    $stmt = $conn->prepare("SELECT uploaded_by FROM TaskFiles WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row)                                               json_error("File not found", 404);
    if (!$isAdmin && (int)$row['uploaded_by'] !== $userId)  json_error("Forbidden", 403);

    $stmt = $conn->prepare("UPDATE TaskFiles SET filename = ? WHERE id = ?");
    $stmt->bind_param("si", $newFilename, $id);
    $ok = $stmt->execute();
    $stmt->close();

    json_ok(["message" => "Filename updated", "filename" => $newFilename]);
}

json_error("Method not allowed", 405);