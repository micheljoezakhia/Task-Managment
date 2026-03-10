<?php
require_once 'cors.php';
require_once 'db_connection.php';

function json_ok($d = []) {
    echo json_encode(["success" => true] + $d);
    exit;
}

/* ======================================================
   INPUT FILTERS
====================================================== */
$status        = trim($_GET['status'] ?? '');
$username      = trim($_GET['username'] ?? '');
$project       = trim($_GET['project'] ?? '');
$customer_name = trim($_GET['customer_name'] ?? '');
$order_type    = trim($_GET['order_type'] ?? '');
$until         = trim($_GET['until'] ?? '');

$project_id    = (int)($_GET['project_id'] ?? 0);
$customer_id   = (int)($_GET['customer_id'] ?? 0);

$page          = max(1, (int)($_GET['page'] ?? 1));
$pageSize      = max(1, min(10000, (int)($_GET['page_size'] ?? 50)));
$offset        = ($page - 1) * $pageSize;

$include_total = (int)($_GET['include_total'] ?? 1);

$where = [];
$bind  = [];
$types = '';

/* ======================================================
   APPLY FILTERS
====================================================== */

# Hard project filter (used when coming from Task / Project context)
if ($project_id > 0) {
    $where[] = "o.project_id = ?";
    $bind[]  = $project_id;
    $types  .= 'i';
}

# Status
if ($status !== '') {
    $where[] = "o.status = ?";
    $bind[]  = $status;
    $types  .= 's';
}

# Username search (partial match)
if ($username !== '') {
    $where[] = "u.username LIKE ?";
    $bind[]  = "%" . $username . "%";
    $types  .= 's';
}

# Project name search (PROJECT orders only — intentional)
if ($project !== '') {
    $where[] = "(o.order_type = 'PROJECT' AND p.name LIKE ?)";
    $bind[]  = "%" . $project . "%";
    $types  .= 's';
}

# DISTRIBUTION → Distributions.customer_id
# PROJECT      → NewProjects.customer_id
# AFTER_SALES  → AfterSales.customer_id
if ($customer_id > 0) {
    $where[] = "(
        (o.order_type = 'DISTRIBUTION' AND d.customer_id = ?)
        OR
        (o.order_type = 'PROJECT'      AND p.customer_id = ?)
        OR
        (o.order_type = 'AFTER_SALES'  AND a.customer_id = ?)
    )";
    $bind[]  = $customer_id;
    $bind[]  = $customer_id;
    $bind[]  = $customer_id;
    $types  .= 'iii';
}

# ✅ FIXED: Customer name search — now covers all 3 order types
if ($customer_name !== '') {
    $where[] = "(
        (o.order_type = 'DISTRIBUTION' AND c_dist.name LIKE ?)
        OR
        (o.order_type = 'PROJECT'      AND c_proj.name LIKE ?)
        OR
        (o.order_type = 'AFTER_SALES'  AND c_as.name   LIKE ?)
    )";
    $bind[]  = "%" . $customer_name . "%";
    $bind[]  = "%" . $customer_name . "%";
    $bind[]  = "%" . $customer_name . "%";
    $types  .= 'sss';
}

# Order Type
if ($order_type !== '') {
    $where[] = "o.order_type = ?";
    $bind[]  = $order_type;
    $types  .= 's';
}

# Date filter
if ($until !== '') {
    $where[] = "o.order_date <= ?";
    $bind[]  = $until;
    $types  .= 's';
}

/* ======================================================
   BASE QUERY WITH JOINS
   
   Three separate Customer joins — one per order type —
   so COALESCE can resolve the correct customer for each.
====================================================== */
$sqlBase = "
    FROM inv_orders o
    LEFT JOIN Users u ON o.user_id = u.id

    -- PROJECT orders: join the project, then its customer
    LEFT JOIN NewProjects p       ON o.project_id      = p.id
    LEFT JOIN Customers   c_proj  ON p.customer_id     = c_proj.id

    -- DISTRIBUTION orders: join the distribution, then its customer
    LEFT JOIN Distributions d     ON o.distribution_id = d.id
    LEFT JOIN Customers     c_dist ON d.customer_id    = c_dist.id

    -- AFTER_SALES orders: join aftersales, its customer, and its linked project
    LEFT JOIN AfterSales  a       ON o.aftersales_id   = a.id
    LEFT JOIN Customers   c_as    ON a.customer_id     = c_as.id
    LEFT JOIN NewProjects ap      ON a.project_id      = ap.id
" . (count($where) ? " WHERE " . implode(" AND ", $where) : "");

/* ======================================================
   PAGINATED SELECT
   
   COALESCE resolves the correct customer/project for
   whichever order type each row represents.
====================================================== */
$sql = "
    SELECT
        o.id,
        o.order_date,
        o.user_id,
        u.username,

        o.order_type,

        -- Project: direct for PROJECT, via AfterSales for AFTER_SALES
        COALESCE(o.project_id, a.project_id)   AS project_id,
        COALESCE(p.name, ap.name)              AS project_name,

        o.distribution_id,
        o.aftersales_id,

        -- ✅ FIXED: unified customer_id and customer_name across all 3 order types
        COALESCE(c_dist.id,   c_proj.id,   c_as.id)   AS customer_id,
        COALESCE(c_dist.name, c_proj.name, c_as.name) AS customer_name,

        o.status,
        o.created_at,
        o.updated_at
    $sqlBase
    ORDER BY o.order_date DESC, o.id DESC
    LIMIT ? OFFSET ?
";

$typesL  = $types . 'ii';
$bindL   = $bind;
$bindL[] = $pageSize;
$bindL[] = $offset;

$st = $conn->prepare($sql);
$st->bind_param($typesL, ...$bindL);
$st->execute();
$rows = $st->get_result()->fetch_all(MYSQLI_ASSOC);
$st->close();

/* ======================================================
   TOTAL COUNT (optional)
====================================================== */
$total = null;

if ($include_total === 1) {
    $sqlCount = "SELECT COUNT(*) AS total $sqlBase";
    $st2 = $conn->prepare($sqlCount);

    if ($types !== '') {
        $st2->bind_param($types, ...$bind);
    }

    $st2->execute();
    $total = (int)($st2->get_result()->fetch_assoc()['total'] ?? 0);
    $st2->close();
}

$has_more = count($rows) === $pageSize;

json_ok([
    "items"      => $rows,
    "page"       => $page,
    "page_size"  => $pageSize,
    "total"      => $total,
    "has_more"   => $has_more
]);