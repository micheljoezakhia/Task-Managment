<?php
// cors.php

// ----------------------------
// FORCE UTF-8 EVERYWHERE
// ----------------------------
ini_set('default_charset', 'UTF-8');
mb_internal_encoding('UTF-8');
mb_http_output('UTF-8');

// ----------------------------
// CORS
// ----------------------------
if (isset($_SERVER['HTTP_ORIGIN'])) {
    $allowed_origins = [
        'http://localhost:5173',
        'https://greenessencelebanon.com',
        'https://www.greenessencelebanon.com'
    ];

    if (in_array($_SERVER['HTTP_ORIGIN'], $allowed_origins, true)) {
        header("Access-Control-Allow-Origin: " . $_SERVER['HTTP_ORIGIN']);
        header("Access-Control-Allow-Credentials: true");
        header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
        header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-User-Id, X-User-Role, X-Teams-Led");
    }
}

// ----------------------------
// RESPONSE HEADERS
// ----------------------------
header("Content-Type: application/json; charset=UTF-8");

// ----------------------------
// PREFLIGHT
// ----------------------------
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}
