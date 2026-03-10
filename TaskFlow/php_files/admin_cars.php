<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_ok($data = []) {
  echo json_encode(["success" => true] + $data);
  exit;
}

function json_error($msg, $code = 400) {
  http_response_code($code);
  echo json_encode(["success" => false, "error" => $msg]);
  exit;
}

function clean_str($v) {
  $v = trim((string)$v);
  return $v === '' ? null : $v;
}

function clean_int($v) {
  if ($v === null) return null;
  if ($v === '') return null;
  if (!is_numeric($v)) return null;
  return (int)$v;
}

function valid_vehicle_type($v) {
  if ($v === null || $v === '') return null;
  $allowed = ["SMALL","FIVE-SEATER","VAN","TRUCK"];
  return in_array($v, $allowed, true) ? $v : false;
}

/* ==========================================================
   GET: list cars (with optional filters)
   /admin_cars.php?search=...&vehicle_type=...&limit=200
========================================================== */
if (($_SERVER["REQUEST_METHOD"] ?? "") === "GET") {
  $search = trim($_GET["search"] ?? "");
  $vehicle_type = trim($_GET["vehicle_type"] ?? "");
  $limit = (int)($_GET["limit"] ?? 200);
  if ($limit <= 0 || $limit > 1000) $limit = 200;

  $where = [];
  $params = [];
  $types = "";

  if ($search !== "") {
    $where[] = "(c.name LIKE ? OR c.brand LIKE ? OR c.type LIKE ?)";
    $like = "%" . $search . "%";
    $params[] = $like; $params[] = $like; $params[] = $like;
    $types .= "sss";
  }

  if ($vehicle_type !== "") {
    $vt = valid_vehicle_type($vehicle_type);
    if ($vt === false) json_error("Invalid vehicle_type filter");
    $where[] = "c.vehicle_type = ?";
    $params[] = $vt;
    $types .= "s";
  }

  $sql = "
    SELECT
      c.id, c.name, c.brand, c.type, c.year, c.number, c.vehicle_type
    FROM cars c
  ";

  if (count($where) > 0) {
    $sql .= " WHERE " . implode(" AND ", $where);
  }

  $sql .= " ORDER BY c.id DESC LIMIT " . $limit;

  $stmt = $conn->prepare($sql);
  if (!$stmt) json_error("Failed to prepare query");

  if (count($params) > 0) {
    $stmt->bind_param($types, ...$params);
  }

  $stmt->execute();
  $res = $stmt->get_result();

  $cars = [];
  while ($row = $res->fetch_assoc()) {
    $cars[] = $row;
  }
  $stmt->close();

  json_ok(["cars" => $cars]);
}

/* ==========================================================
   POST: CRUD via action
   body: { action: "add" | "edit" | "delete", ... }
========================================================== */
if (($_SERVER["REQUEST_METHOD"] ?? "") !== "POST") {
  json_error("Invalid request method", 405);
}

$input = json_decode(file_get_contents("php://input"), true);
if (!is_array($input)) json_error("Invalid JSON body");

$action = trim($input["action"] ?? "");
if ($action === "") json_error("Missing action");

if ($action === "add") {
  $name = clean_str($input["name"] ?? "");
  if (!$name) json_error("Car name is required");

  $brand = clean_str($input["brand"] ?? null);
  $type  = clean_str($input["type"] ?? null);
  $year  = clean_int($input["year"] ?? null);
  $number = clean_int($input["number"] ?? null);

  $vehicle_type = $input["vehicle_type"] ?? null;
  $vehicle_type = ($vehicle_type === null) ? null : trim((string)$vehicle_type);
  $vehicle_type = valid_vehicle_type($vehicle_type);
  if ($vehicle_type === false) json_error("Invalid vehicle_type");

  $stmt = $conn->prepare("
    INSERT INTO cars (name, brand, type, year, number, vehicle_type)
    VALUES (?, ?, ?, ?, ?, ?)
  ");
  if (!$stmt) json_error("Failed to prepare insert");

  // year (i) can be null in MySQLi; binding null is OK.
  $stmt->bind_param("sssiss", $name, $brand, $type, $year, $number, $vehicle_type);

  if (!$stmt->execute()) {
    $err = $stmt->error ?: "Failed to add car";
    $stmt->close();
    json_error($err, 500);
  }

  $id = $stmt->insert_id;
  $stmt->close();

  json_ok(["id" => $id]);
}

if ($action === "edit") {
  $id = (int)($input["id"] ?? 0);
  if ($id <= 0) json_error("Missing car id");

  $name = clean_str($input["name"] ?? "");
  if (!$name) json_error("Car name is required");

  $brand = clean_str($input["brand"] ?? null);
  $type  = clean_str($input["type"] ?? null);
  $year  = clean_int($input["year"] ?? null);
  $number = clean_int($input["number"] ?? null);

  $vehicle_type = $input["vehicle_type"] ?? null;
  $vehicle_type = ($vehicle_type === null) ? null : trim((string)$vehicle_type);
  $vehicle_type = valid_vehicle_type($vehicle_type);
  if ($vehicle_type === false) json_error("Invalid vehicle_type");

  $stmt = $conn->prepare("
    UPDATE cars
    SET name = ?, brand = ?, type = ?, year = ?, number = ?, vehicle_type = ?
    WHERE id = ?
    LIMIT 1
  ");
  if (!$stmt) json_error("Failed to prepare update");

  $stmt->bind_param("sssissi", $name, $brand, $type, $year, $number, $vehicle_type, $id);

  if (!$stmt->execute()) {
    $err = $stmt->error ?: "Failed to update car";
    $stmt->close();
    json_error($err, 500);
  }

  if ($stmt->affected_rows === 0) {
    // Might be "no changes" or invalid ID. Check existence.
    $stmt->close();
    $check = $conn->prepare("SELECT id FROM cars WHERE id = ? LIMIT 1");
    $check->bind_param("i", $id);
    $check->execute();
    $r = $check->get_result();
    $exists = $r && $r->num_rows > 0;
    $check->close();
    if (!$exists) json_error("Car not found", 404);
  } else {
    $stmt->close();
  }

  json_ok();
}

if ($action === "delete") {
  $id = (int)($input["id"] ?? 0);
  if ($id <= 0) json_error("Missing car id");

  $stmt = $conn->prepare("DELETE FROM cars WHERE id = ? LIMIT 1");
  if (!$stmt) json_error("Failed to prepare delete");

  $stmt->bind_param("i", $id);

  if (!$stmt->execute()) {
    // FK constraint etc.
    $err = $stmt->error ?: "Failed to delete car";
    $stmt->close();
    json_error($err, 500);
  }

  if ($stmt->affected_rows === 0) {
    $stmt->close();
    json_error("Car not found", 404);
  }

  $stmt->close();
  json_ok();
}

json_error("Invalid action");
