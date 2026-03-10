<?php
require_once 'cors.php';
require_once 'db_connection.php';

header("Content-Type: application/json; charset=UTF-8");

function json_ok(array $data = []): void {
  echo json_encode(["success" => true] + $data);
  exit;
}

function json_error(string $message, int $code = 400, array $extra = []): void {
  http_response_code($code);
  echo json_encode(["success" => false, "error" => $message] + $extra);
  exit;
}

function get_json_body(): ?array {
  $raw = file_get_contents("php://input");
  if (!$raw) return null;
  $data = json_decode($raw, true);
  return is_array($data) ? $data : null;
}

function as_int($v): ?int {
  if ($v === null || $v === "") return null;
  if (is_int($v)) return $v;
  if (is_numeric($v)) return (int)$v;
  return null;
}

function as_str($v): ?string {
  if ($v === null) return null;
  $s = trim((string)$v);
  return $s === "" ? null : $s;
}

function clamp_score($v): ?int {
  if ($v === null || $v === "") return null;
  if (!is_numeric($v)) return null;
  return (int)$v;
}

$body = get_json_body();
$payload = is_array($body) ? $body : $_POST;
$appraisal_id = as_int($payload["appraisal_id"] ?? null);

$mode = as_str($payload["mode"] ?? null);
if ($mode === null && $appraisal_id !== null) {
  $mode = "update";
}
if ($mode === null) {
  $mode = "create";
}

$ALLOWED_APPRAISAL_TYPES = ["regular", "trial"];
$ALLOWED_OVERALL = ["below_satisfactory", "satisfactory", "above_satisfactory"];
$ALLOWED_APPRAISEE_AGREEMENT = ["agree_all", "agree_except"];

$ALLOWED_KEYS = [
  "amount",
  "efficiency",
  "skills",
  "knowledge",
  "inter_communication",
  "job_progress",
  "new_unusual_situations",
  "responsiveness",
  "punctuality",
  "compliance",
  "manners",
  "discipline",
  "co_workers",
  "appearance",
];

$employee_id    = as_int($payload["employee_id"] ?? null);
$supervisor_id  = as_int($payload["supervisor_id"] ?? null);
$created_by     = as_int($payload["created_by"] ?? null);

$appraisal_type = as_str($payload["appraisal_type"] ?? null);
$appraisal_date = as_str($payload["appraisal_date"] ?? null);
$team_id        = as_int($payload["team_id"] ?? null);

$overall_rating       = as_str($payload["overall_rating"] ?? null);
$improvement_notes    = as_str($payload["improvement_notes"] ?? null);
$training_plan        = as_str($payload["training_plan"] ?? null);
$appraisee_agreement  = as_str($payload["appraisee_agreement"] ?? null);

// Both signatures are optional
$appraiser_signature  = as_str($payload["appraiser_signature"] ?? null);
$appraisee_signature  = as_str($payload["appraisee_signature"] ?? null);

$scores_in = $payload["scores"] ?? null;

// Required checks
$missing = [];
if (!$employee_id)     $missing[] = "employee_id";
if (!$supervisor_id)   $missing[] = "supervisor_id";
if (!$created_by)      $missing[] = "created_by";
if (!$appraisal_type)  $missing[] = "appraisal_type";
if (!$appraisal_date)  $missing[] = "appraisal_date";
if ($team_id === null) $missing[] = "team_id";
if (!$overall_rating)  $missing[] = "overall_rating";
if ($scores_in === null) $missing[] = "scores";

// Signatures are now OPTIONAL - can be added during creation or later by admin

if ($missing) {
  json_error("Missing required fields.", 400, ["missing" => $missing]);
}

if ($team_id <= 0) {
  json_error("Invalid team_id.", 400, ["team_id" => $team_id]);
}

if (!in_array($appraisal_type, $ALLOWED_APPRAISAL_TYPES, true)) {
  json_error("Invalid appraisal_type. Allowed: regular, trial", 400, ["appraisal_type" => $appraisal_type]);
}

if (!in_array($overall_rating, $ALLOWED_OVERALL, true)) {
  json_error(
    "Invalid overall_rating. Allowed: below_satisfactory, satisfactory, above_satisfactory",
    400,
    ["overall_rating" => $overall_rating]
  );
}

if ($appraisee_agreement !== null && !in_array($appraisee_agreement, $ALLOWED_APPRAISEE_AGREEMENT, true)) {
  json_error(
    "Invalid appraisee_agreement. Allowed: agree_all, agree_except, or null",
    400,
    ["appraisee_agreement" => $appraisee_agreement]
  );
}

if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $appraisal_date)) {
  json_error("Invalid appraisal_date format. Use YYYY-MM-DD", 400, ["appraisal_date" => $appraisal_date]);
}

// Validate signature format (if provided)
if ($appraiser_signature && !preg_match('/^data:image\/(png|jpeg|jpg);base64,/', $appraiser_signature)) {
  json_error("Invalid appraiser_signature format. Must be base64 image.", 400);
}

if ($appraisee_signature && !preg_match('/^data:image\/(png|jpeg|jpg);base64,/', $appraisee_signature)) {
  json_error("Invalid appraisee_signature format. Must be base64 image.", 400);
}

$score_map = [];

if (is_array($scores_in) && array_keys($scores_in) !== range(0, count($scores_in) - 1)) {
  foreach ($scores_in as $k => $v) {
    $k = as_str($k);
    $n = clamp_score($v);
    if ($k !== null) $score_map[$k] = $n;
  }
}
elseif (is_array($scores_in)) {
  foreach ($scores_in as $row) {
    if (!is_array($row)) continue;
    $k = as_str($row["category_key"] ?? null);
    $n = clamp_score($row["score"] ?? null);
    if ($k !== null) $score_map[$k] = $n;
  }
} else {
  json_error("scores must be an object or an array.", 400);
}

$allowed_set = array_flip($ALLOWED_KEYS);

$bad_keys = [];
$bad_scores = [];
$missing_keys = [];

foreach ($score_map as $k => $n) {
  if (!isset($allowed_set[$k])) $bad_keys[] = $k;
  if ($n === null || $n < 0 || $n > 10) $bad_scores[$k] = $n;
}

foreach ($ALLOWED_KEYS as $k) {
  if (!array_key_exists($k, $score_map)) $missing_keys[] = $k;
}

if ($bad_keys) {
  json_error("Invalid category_key(s) provided.", 400, ["invalid_keys" => $bad_keys]);
}
if ($bad_scores) {
  json_error("Invalid score(s). Must be integer 0..10.", 400, ["invalid_scores" => $bad_scores]);
}
if ($missing_keys) {
  json_error("Missing score(s) for required category_key(s).", 400, ["missing_scores_for" => $missing_keys]);
}

function users_exist(mysqli $conn, array $ids): bool {
  $ids = array_values(array_unique(array_filter($ids, fn($x) => is_int($x) && $x > 0)));
  if (!$ids) return true;
  $placeholders = implode(",", array_fill(0, count($ids), "?"));
  $types = str_repeat("i", count($ids));
  $sql = "SELECT COUNT(*) AS cnt FROM Users WHERE id IN ($placeholders)";
  $stmt = $conn->prepare($sql);
  if (!$stmt) return false;
  $stmt->bind_param($types, ...$ids);
  $stmt->execute();
  $row = $stmt->get_result()->fetch_assoc();
  $stmt->close();
  return ((int)($row["cnt"] ?? 0) === count($ids));
}

if (!users_exist($conn, [$employee_id, $supervisor_id, $created_by])) {
  json_error("One or more user IDs do not exist in Users table.", 400);
}

// UPDATE MODE
if ($mode === "update") {

  if (!$appraisal_id) {
    json_error("Missing appraisal_id for update.", 400);
  }

  $stmt = $conn->prepare("
    SELECT locked, appraiser_signature, appraisee_signature
    FROM employee_appraisals
    WHERE id = ?
  ");
  $stmt->bind_param("i", $appraisal_id);
  $stmt->execute();
  $existing = $stmt->get_result()->fetch_assoc();
  $stmt->close();

  if (!$existing) {
    json_error("Appraisal not found.", 404);
  }

  $isAdmin = ($_SERVER["HTTP_X_USER_ROLE"] ?? "") === "admin";

  if ((int)$existing["locked"] === 1 && !$isAdmin) {
    json_error("This appraisal is locked and cannot be edited.", 403);
  }

  $conn->begin_transaction();

  try {
    $updateFields = [];
    $updateValues = [];
    $updateTypes = "";

    $updateFields[] = "employee_id = ?";
    $updateValues[] = $employee_id;
    $updateTypes .= "i";

    $updateFields[] = "supervisor_id = ?";
    $updateValues[] = $supervisor_id;
    $updateTypes .= "i";

    $updateFields[] = "appraisal_type = ?";
    $updateValues[] = $appraisal_type;
    $updateTypes .= "s";

    $updateFields[] = "appraisal_date = ?";
    $updateValues[] = $appraisal_date;
    $updateTypes .= "s";

    $updateFields[] = "team_id = ?";
    $updateValues[] = $team_id;
    $updateTypes .= "i";

    $updateFields[] = "overall_rating = ?";
    $updateValues[] = $overall_rating;
    $updateTypes .= "s";

    $updateFields[] = "improvement_notes = ?";
    $updateValues[] = $improvement_notes;
    $updateTypes .= "s";

    $updateFields[] = "training_plan = ?";
    $updateValues[] = $training_plan;
    $updateTypes .= "s";

    $updateFields[] = "appraisee_agreement = ?";
    $updateValues[] = $appraisee_agreement;
    $updateTypes .= "s";

    if ($appraiser_signature !== null) {
      $updateFields[] = "appraiser_signature = ?";
      $updateValues[] = $appraiser_signature;
      $updateTypes .= "s";

      $updateFields[] = "appraiser_signed_at = NOW()";
    }

    if ($appraisee_signature !== null) {
      $updateFields[] = "appraisee_signature = ?";
      $updateValues[] = $appraisee_signature;
      $updateTypes .= "s";

      $updateFields[] = "appraisee_signed_at = NOW()";
    }

    $updateValues[] = $appraisal_id;
    $updateTypes .= "i";

    $sql = "
      UPDATE employee_appraisals
      SET " . implode(", ", $updateFields) . "
      WHERE id = ?
    ";

    $stmt = $conn->prepare($sql);
    $stmt->bind_param($updateTypes, ...$updateValues);

    if (!$stmt->execute()) {
      throw new Exception($stmt->error);
    }
    $stmt->close();

    $conn->query("
      DELETE FROM employee_appraisal_scores
      WHERE appraisal_id = {$appraisal_id}
    ");

    $stmt2 = $conn->prepare("
      INSERT INTO employee_appraisal_scores
        (appraisal_id, category_key, score)
      VALUES (?, ?, ?)
    ");

    foreach ($ALLOWED_KEYS as $k) {
      $score = (int)$score_map[$k];
      $stmt2->bind_param("isi", $appraisal_id, $k, $score);
      if (!$stmt2->execute()) {
        throw new Exception("Score insert failed for {$k}");
      }
    }

    $stmt2->close();
    $conn->commit();

    json_ok([
      "appraisal_id" => $appraisal_id,
      "updated" => true
    ]);
    exit;

  } catch (Throwable $e) {
    $conn->rollback();
    json_error("Failed to update appraisal.", 500, [
      "details" => $e->getMessage()
    ]);
  }
}

// CREATE MODE
$conn->begin_transaction();

try {
  $sql = "
    INSERT INTO employee_appraisals
      (employee_id, supervisor_id, created_by, appraisal_type, appraisal_date, team_id, overall_rating, improvement_notes, training_plan, appraisee_agreement, appraiser_signature, appraisee_signature, appraiser_signed_at, appraisee_signed_at, locked)
    VALUES
      (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, " . ($appraiser_signature ? "NOW()" : "NULL") . ", " . ($appraisee_signature ? "NOW()" : "NULL") . ", 1)
  ";
  $stmt = $conn->prepare($sql);
  if (!$stmt) {
    throw new Exception("Prepare failed: " . $conn->error);
  }

  $stmt->bind_param(
    "iiississssss",
    $employee_id,
    $supervisor_id,
    $created_by,
    $appraisal_type,
    $appraisal_date,
    $team_id,
    $overall_rating,
    $improvement_notes,
    $training_plan,
    $appraisee_agreement,
    $appraiser_signature,
    $appraisee_signature
  );

  if (!$stmt->execute()) {
    throw new Exception("Insert appraisal failed: " . $stmt->error);
  }

  $appraisal_id = (int)$conn->insert_id;
  $stmt->close();

  $sqlScore = "
    INSERT INTO employee_appraisal_scores (appraisal_id, category_key, score)
    VALUES (?, ?, ?)
  ";
  $stmt2 = $conn->prepare($sqlScore);
  if (!$stmt2) {
    throw new Exception("Prepare failed (scores): " . $conn->error);
  }

  foreach ($ALLOWED_KEYS as $k) {
    $score = (int)$score_map[$k];
    $stmt2->bind_param("isi", $appraisal_id, $k, $score);
    if (!$stmt2->execute()) {
      throw new Exception("Insert score failed for {$k}: " . $stmt2->error);
    }
  }

  $stmt2->close();
  $conn->commit();

  json_ok([
    "appraisal_id" => $appraisal_id,
    "locked" => 1,
  ]);

} catch (Throwable $e) {
  $conn->rollback();
  json_error("Failed to submit appraisal.", 500, [
    "details" => $e->getMessage()
  ]);
}