<?php
include_once 'cors.php';
include_once 'db_connection.php';

header('Content-Type: application/json');

function json_error($msg, $code = 400) {
    http_response_code($code);
    echo json_encode(["status" => "error", "message" => $msg]);
    exit();
}

function json_ok($data = []) {
    echo json_encode(["status" => "success"] + $data);
    exit();
}

/* -----------------------------
   Normalization
----------------------------- */
function normalize($str) {
    $str = mb_strtolower($str);
    $str = preg_replace('/[^a-z0-9\s]/', '', $str);
    $str = preg_replace('/\s+/', ' ', $str);
    return trim($str);
}

/* -----------------------------
   Token similarity
----------------------------- */
function token_similarity($a, $b) {

    $aTokens = explode(' ', $a);
    $bTokens = explode(' ', $b);

    $matches = array_intersect($aTokens, $bTokens);
    $total   = max(count($aTokens), count($bTokens));

    if ($total === 0) return 0;

    return (count($matches) / $total) * 100;
}

/* -----------------------------
   Typo similarity
----------------------------- */
function typo_similarity($a, $b) {

    $lev = levenshtein($a, $b);
    $max = max(strlen($a), strlen($b));

    if ($max === 0) return 100;

    return (1 - $lev / $max) * 100;
}

/* -----------------------------
   Combined similarity score
----------------------------- */
function project_similarity($input, $existing) {

    $inputNorm    = normalize($input);
    $existingNorm = normalize($existing);

    similar_text($inputNorm, $existingNorm, $textScore);

    $tokenScore = token_similarity($inputNorm, $existingNorm);
    $typoScore  = typo_similarity($inputNorm, $existingNorm);

    // Weighted score
    return ($textScore * 0.4) + ($tokenScore * 0.4) + ($typoScore * 0.2);
}

/* -----------------------------
   Input
----------------------------- */

$name = trim((string)($_GET['name'] ?? ''));

if (strlen($name) < 2) {
    json_ok(["similar" => []]);
}

/* -----------------------------
   Candidate filtering
   (limits DB search space)
----------------------------- */

$tokens = array_filter(explode(' ', $name), fn($t) => strlen($t) >= 2);

$whereParts = ["name LIKE ?"];
$params     = ['%' . $name . '%'];
$types      = "s";

foreach ($tokens as $token) {
    $whereParts[] = "name LIKE ?";
    $params[]     = '%' . $token . '%';
    $types       .= "s";
}

$whereSQL = implode(' OR ', $whereParts);

$stmt = $conn->prepare("
    SELECT id, name
    FROM NewProjects
    WHERE $whereSQL
    ORDER BY name
    LIMIT 50
");

if (!$stmt) {
    json_error("Prepare failed: " . $conn->error, 500);
}

/* -----------------------------
   Bind parameters dynamically
----------------------------- */

$bindParams = array_merge([$types], $params);
$refs = [];

foreach ($bindParams as $key => $value) {
    $refs[$key] = &$bindParams[$key];
}

call_user_func_array([$stmt, 'bind_param'], $refs);

$stmt->execute();
$result = $stmt->get_result();

/* -----------------------------
   Similarity detection
----------------------------- */

$THRESHOLD = 70; // balanced threshold
$similar   = [];

while ($row = $result->fetch_assoc()) {

    $score = project_similarity($name, $row['name']);

    if ($score >= $THRESHOLD) {

        $similar[] = [
            "id"         => (int)$row['id'],
            "name"       => $row['name'],
            "similarity" => round($score)
        ];
    }
}

/* -----------------------------
   Cleanup
----------------------------- */

$stmt->close();
$conn->close();

/* -----------------------------
   Sort by similarity
----------------------------- */

usort($similar, fn($a, $b) => $b['similarity'] <=> $a['similarity']);

$similar = array_slice($similar, 0, 5);

json_ok(["similar" => $similar]);