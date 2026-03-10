<?php
// Database connection
$servername = "greenessencelebanon.com";
$username   = "emartsbi_anthouser";
$password   = "Greenessence1#";
$dbname     = "emartsbi_automation";
$charset    = "utf8mb4";

$conn = new mysqli($servername, $username, $password, $dbname);

// Check connection
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["error" => "Connection failed: " . $conn->connect_error]);
    exit;
}

$conn->set_charset($charset);

date_default_timezone_set('Asia/Beirut'); // PHP-side (for any date() usage)

if (!$conn->query("SET time_zone = 'Asia/Beirut'")) {
    $offset = date('P'); // e.g. "+02:00"
    $conn->query("SET time_zone = '$offset'");
}