<?php
// Notifications/notification_helpers.php

function createNotification(
    mysqli $conn,
    int $user_id,
    string $message,
    string $type,
    ?int $project_id = null,
    ?int $team_id = null,
    ?int $task_id = null,
    ?string $link = null,
    ?array $metadata = null
): int {

    $metadata_json = $metadata ? json_encode($metadata, JSON_UNESCAPED_UNICODE) : null;

    $stmt = $conn->prepare("
        INSERT INTO Notifications
            (user_id, project_id, team_id, task_id, metadata, message, link, type, is_read, created_at)
        VALUES
            (?, ?, ?, ?, ?, ?, ?, ?, 0, NOW())
    ");

    if (!$stmt) return 0;

    $stmt->bind_param(
        "iiiissss",
        $user_id,
        $project_id,
        $team_id,
        $task_id,
        $metadata_json,
        $message,
        $link,
        $type
    );

    if (!$stmt->execute()) {
        $stmt->close();
        return 0;
    }

    $id = (int)$conn->insert_id;
    $stmt->close();
    return $id;
}

function notifyTaskAssigned(
    mysqli $conn,
    int $assignee_user_id,
    int $task_id,
    string $task_title,
    string $assigner_name,
    int $project_id,
    int $team_id
) {
    // 🔹 Fetch project name
    $project_name = "";

    $stmt = $conn->prepare("SELECT name FROM NewProjects WHERE id = ?");
    if ($stmt) {
        $stmt->bind_param("i", $project_id);
        $stmt->execute();
        $res = $stmt->get_result()->fetch_assoc();
        $project_name = $res['name'] ?? "";
        $stmt->close();
    }

    // 🔹 Build professional message
    $message = $project_name
        ? "You are assigned to \"$task_title\" in \"$project_name\""
        : "You are assigned to \"$task_title\"";

    return createNotification(
        $conn,
        $assignee_user_id,
        $message,
        "task",
        $project_id,
        $team_id,
        $task_id,
        "/daily-log?projectId=$project_id&taskId=$task_id",
        [
            "event" => "task_assigned",
            "project_name" => $project_name,
            "task_title" => $task_title,
            "assigner" => $assigner_name
        ]
    );
}

/**
 * Notify all users in assigned teams about a new project
 * 
 * @param mysqli $conn Database connection
 * @param int $project_id The newly created project ID
 * @param string $project_name The project name
 * @param array $team_ids Array of team IDs assigned to the project
 * @param string $creator_name Name of the user who created the project
 * @return int Number of notifications created
 */
function notifyProjectAssignment(
    mysqli $conn,
    int $project_id,
    string $project_name,
    array $team_ids,
    string $creator_name
): int {
    if (empty($team_ids)) {
        return 0;
    }

    $notificationCount = 0;

    // 🔹 For each assigned team
    foreach ($team_ids as $team_id) {
        // Fetch team name
        $team_name = "";
        $stmt = $conn->prepare("SELECT name FROM Teams WHERE id = ?");
        if ($stmt) {
            $stmt->bind_param("i", $team_id);
            $stmt->execute();
            $res = $stmt->get_result()->fetch_assoc();
            $team_name = $res['name'] ?? "Team";
            $stmt->close();
        }

        // 🔹 Get all users in this team
        $stmt = $conn->prepare("
            SELECT DISTINCT u.id, u.username
            FROM Users u
            INNER JOIN UserTeams ut ON u.id = ut.user_id
            WHERE ut.team_id = ? AND u.is_active = 1
        ");
        
        if (!$stmt) continue;

        $stmt->bind_param("i", $team_id);
        $stmt->execute();
        $result = $stmt->get_result();

        // 🔹 Create notification for each team member
        while ($user = $result->fetch_assoc()) {
            $user_id = (int)$user['id'];

            $message = "Your team \"$team_name\" has been assigned to project \"$project_name\"";

            $created = createNotification(
                $conn,
                $user_id,
                $message,
                "project",
                $project_id,
                $team_id,
                null, // no task_id
                "/projects?projectId=$project_id",
                [
                    "event" => "project_assigned",
                    "project_name" => $project_name,
                    "team_name" => $team_name,
                    "creator" => $creator_name
                ]
            );

            if ($created > 0) {
                $notificationCount++;
            }
        }

        $stmt->close();
    }

    return $notificationCount;
}

/**
 * Notify only ADMIN users about a new customer being added to the system
 * (Much faster - only notifies ~5-10 admins instead of all users)
 * 
 * @param mysqli $conn Database connection
 * @param int $customer_id The newly created customer ID
 * @param string $customer_name The customer name
 * @param string $creator_name Name of the user who added the customer
 * @return int Number of notifications created
 */
function notifyCustomerAdded(
    mysqli $conn,
    int $customer_id,
    string $customer_name,
    string $creator_name
): int {
    $notificationCount = 0;

    // 🔹 Get only ADMIN users (MUCH FASTER!)
    $stmt = $conn->prepare("
        SELECT id, username
        FROM Users
        WHERE is_active = 1 AND is_admin = 1
    ");
    
    if (!$stmt) {
        error_log("[Notifications] Failed to prepare statement for getting active users");
        return 0;
    }

    $stmt->execute();
    $result = $stmt->get_result();

    // 🔹 Create notification for each admin user
    while ($user = $result->fetch_assoc()) {
        $user_id = (int)$user['id'];

        $message = "New customer \"$customer_name\" has been added to the system";

        $created = createNotification(
            $conn,
            $user_id,
            $message,
            "customer",
            null, // no project_id
            null, // no team_id
            null, // no task_id
            "/customers", // Navigate to customers page
            [
                "event" => "customer_added",
                "customer_name" => $customer_name,
                "customer_id" => $customer_id,
                "creator" => $creator_name
            ]
        );

        if ($created > 0) {
            $notificationCount++;
        }
    }

    $stmt->close();

    return $notificationCount;
}
function notifyStockManagersOrderCreated(
    mysqli $conn,
    int $order_id,
    int $creator_user_id,
    string $order_type,
    ?int $project_id = null,
    ?int $distribution_id = null,
    ?int $aftersales_id = null
): int {

    // 1) Get creator username
    $creator_username = "Someone";
    $stmt = $conn->prepare("SELECT username FROM Users WHERE id = ?");
    if ($stmt) {
        $stmt->bind_param("i", $creator_user_id);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $creator_username = $row["username"] ?? $creator_username;
        $stmt->close();
    }

    // 2) Build message based on type
    $message = $creator_username . " made an inventory order";

    if ($order_type === "PROJECT" && $project_id) {
        $stmt = $conn->prepare("
            SELECT p.name AS project_name, c.name AS customer_name
            FROM NewProjects p
            LEFT JOIN Customers c ON c.id = p.customer_id
            WHERE p.id = ?
            LIMIT 1
        ");
        if ($stmt) {
            $stmt->bind_param("i", $project_id);
            $stmt->execute();
            $row = $stmt->get_result()->fetch_assoc();
            $project_name = $row["project_name"] ?? "";
            $customer_name = $row["customer_name"] ?? "";
            $stmt->close();

            if ($project_name) {
                $message .= " for project \"$project_name\"";
                if ($customer_name) $message .= " (Customer: $customer_name)";
            }
        }
    }

    if ($order_type === "DISTRIBUTION" && $distribution_id) {
        // We'll fully finalize copy/text next, but this is already wired.
        $stmt = $conn->prepare("
            SELECT d.id AS distribution_id, c.name AS customer_name
            FROM Distributions d
            LEFT JOIN Customers c ON c.id = d.customer_id
            WHERE d.id = ?
            LIMIT 1
        ");
        if ($stmt) {
            $stmt->bind_param("i", $distribution_id);
            $stmt->execute();
            $row = $stmt->get_result()->fetch_assoc();
            $customer_name = $row["customer_name"] ?? "";
            $stmt->close();

            if ($customer_name) {
                $message .= " for customer \"$customer_name\" (Distribution #$distribution_id)";
            } else {
                $message .= " for distribution #$distribution_id";
            }
        }
    }

    if ($order_type === "AFTER_SALES" && $aftersales_id) {
        // We'll fully finalize copy/text next, but this is already wired.
        $stmt = $conn->prepare("
            SELECT a.id AS aftersales_id, c.name AS customer_name
            FROM AfterSales a
            LEFT JOIN Customers c ON c.id = a.customer_id
            WHERE a.id = ?
            LIMIT 1
        ");
        if ($stmt) {
            $stmt->bind_param("i", $aftersales_id);
            $stmt->execute();
            $row = $stmt->get_result()->fetch_assoc();
            $customer_name = $row["customer_name"] ?? "";
            $stmt->close();

            if ($customer_name) {
                $message .= " for after-sales ticket #$aftersales_id (Customer: $customer_name)";
            } else {
                $message .= " for after-sales ticket #$aftersales_id";
            }
        }
    }

    $recipients = [115];

    // If none found, do nothing gracefully
    if (empty($recipients)) return 0;

    // 4) Insert notifications
    $count = 0;

    // Link target (adjust to your real route)
    $link = "/orders/$order_id";

    foreach ($recipients as $stock_user_id) {
        $created = createNotification(
            $conn,
            $stock_user_id,
            $message,
            "inventory_order",
            $project_id,     // project_id
            null,            // team_id (not needed)
            null,            // task_id
            $link,
            [
                "event" => "inv_order_created",
                "order_id" => $order_id,
                "order_type" => $order_type,
                "creator_user_id" => $creator_user_id,
                "creator_username" => $creator_username,
                "project_id" => $project_id,
                "distribution_id" => $distribution_id,
                "aftersales_id" => $aftersales_id
            ]
        );

        if ($created > 0) $count++;
    }

    return $count;
}/**
 * Notify order creator when an order item becomes READY
 */
function notifyOrderItemReady(
    mysqli $conn,
    int $inv_order_item_id
): int {

    // 1) Get order + creator + product
    $stmt = $conn->prepare("
        SELECT 
            o.id AS order_id,
            o.user_id AS order_user_id,
            p.name AS product_name
        FROM inv_order_items i
        INNER JOIN inv_orders o ON o.id = i.order_id
        INNER JOIN Products p ON p.id = i.product_id
        WHERE i.id = ?
        LIMIT 1
    ");

    if (!$stmt) return 0;

    $stmt->bind_param("i", $inv_order_item_id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row) return 0;

    $order_id   = (int)$row['order_id'];
    $user_id    = (int)$row['order_user_id'];
    $product    = $row['product_name'] ?? 'An item';

    // 2) Build message
    $message = "Your order item \"$product\" is ready";

    // 3) Create notification
    return createNotification(
        $conn,
        $user_id,
        $message,
        "inventory_item_ready",
        null, // project_id (optional later)
        null,
        null,
        "/orders/$order_id",
        [
            "event" => "order_item_ready",
            "order_id" => $order_id,
            "order_item_id" => $inv_order_item_id,
            "product_name" => $product
        ]
    );
}
/**
 * Notify order creator when an order item is rejected
 */
function notifyOrderItemRejected(
    mysqli $conn,
    int $inv_order_item_id,
    ?string $reason = null
): int {

    // 1) Fetch order, creator, product
    $stmt = $conn->prepare("
        SELECT
            o.id AS order_id,
            o.user_id AS order_user_id,
            p.name AS product_name
        FROM inv_order_items i
        INNER JOIN inv_orders o ON o.id = i.order_id
        INNER JOIN Products p ON p.id = i.product_id
        WHERE i.id = ?
        LIMIT 1
    ");

    if (!$stmt) return 0;

    $stmt->bind_param("i", $inv_order_item_id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$row) return 0;

    $order_id = (int)$row['order_id'];
    $user_id  = (int)$row['order_user_id'];
    $product  = $row['product_name'] ?? 'An item';

    // 2) Build message
    $message = "Your order item \"$product\" was rejected";
    if ($reason) {
        $message .= " (Reason: $reason)";
    }

    // 3) Create notification
    return createNotification(
        $conn,
        $user_id,
        $message,
        "inventory_item_rejected",
        null,
        null,
        null,
        "/orders/$order_id",
        [
            "event" => "order_item_rejected",
            "order_id" => $order_id,
            "order_item_id" => $inv_order_item_id,
            "product_name" => $product,
            "reason" => $reason
        ]
    );
}
/**
 * Notify stock manager when a project return is requested
 */
function notifyProjectReturnRequested(
    mysqli $conn,
    int $project_id,
    int $requested_by,
    int $items_count
): int {

    // 1) Fetch requester username
    $username = "Someone";
    $stmt = $conn->prepare("SELECT username FROM Users WHERE id = ?");
    if ($stmt) {
        $stmt->bind_param("i", $requested_by);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $username = $row["username"] ?? $username;
        $stmt->close();
    }

    // 2) Fetch project name
    $project_name = "a project";
    $stmt = $conn->prepare("SELECT name FROM NewProjects WHERE id = ?");
    if ($stmt) {
        $stmt->bind_param("i", $project_id);
        $stmt->execute();
        $row = $stmt->get_result()->fetch_assoc();
        $project_name = $row["name"] ?? $project_name;
        $stmt->close();
    }

    // 3) Build message
    $message = sprintf(
        '%s requested a return for project "%s" (%d item%s)',
        $username,
        $project_name,
        $items_count,
        $items_count === 1 ? "" : "s"
    );

    // 4) Notify stock manager (Jean)
    return createNotification(
        $conn,
        115, // Jean_Chmouni
        $message,
        "inventory_return_requested",
        $project_id,
        null,
        null,
        "/projects/$project_id?tab=returns",
        [
            "event" => "project_return_requested",
            "project_id" => $project_id,
            "requested_by" => $requested_by,
            "items_count" => $items_count
        ]
    );
}
/**
 * Notify all ADMIN users that a customer survey was sent
 */
function notifyCustomerSurveySentAdmins(
    mysqli $conn,
    int $survey_id,
    int $customer_id,
    string $customer_name,
    string $channel,
    ?string $sent_to,
    ?int $sender_user_id = null
): int {
    $count = 0;

    // Sender name (optional)
    $sender_name = "Someone";
    if ($sender_user_id) {
        $st = $conn->prepare("SELECT username FROM Users WHERE id = ? LIMIT 1");
        if ($st) {
            $st->bind_param("i", $sender_user_id);
            $st->execute();
            $r = $st->get_result()->fetch_assoc();
            $sender_name = $r["username"] ?? $sender_name;
            $st->close();
        }
    }

    // Get admins
    $stmt = $conn->prepare("
        SELECT id
        FROM Users
        WHERE is_active = 1 AND is_admin = 1
    ");
    if (!$stmt) return 0;

    $stmt->execute();
    $res = $stmt->get_result();

    $dest = $sent_to ? " to $sent_to" : "";
    $message = "Customer survey sent to \"$customer_name\" ($channel)$dest — by $sender_name";

    while ($row = $res->fetch_assoc()) {
        $admin_id = (int)$row["id"];

        $created = createNotification(
            $conn,
            $admin_id,
            $message,
            "customer_survey_sent",
            null,
            null,
            null,
            "/hr-forms/customer-surveys?customerId=$customer_id",
            [
                "event" => "customer_survey_sent",
                "survey_id" => $survey_id,
                "customer_id" => $customer_id,
                "customer_name" => $customer_name,
                "channel" => $channel,
                "sent_to" => $sent_to,
                "sender_user_id" => $sender_user_id,
                "sender_name" => $sender_name
            ]
        );

        if ($created > 0) $count++;
    }

    $stmt->close();
    return $count;
}

/**
 * Notify all ADMIN users that a customer survey was submitted (completed)
 */
function notifyCustomerSurveyCompletedAdmins(
    mysqli $conn,
    int $survey_id,
    int $customer_id,
    string $customer_name,
    ?float $avg_rating = null
): int {
    $count = 0;

    // Get admins
    $stmt = $conn->prepare("
        SELECT id
        FROM Users
        WHERE is_active = 1 AND is_admin = 1
    ");
    if (!$stmt) return 0;

    $stmt->execute();
    $res = $stmt->get_result();

    $ratingText = ($avg_rating !== null) ? " (Avg: " . number_format($avg_rating, 2) . "/5)" : "";
    $message = "Customer survey received from \"$customer_name\"$ratingText";

    while ($row = $res->fetch_assoc()) {
        $admin_id = (int)$row["id"];

        $created = createNotification(
            $conn,
            $admin_id,
            $message,
            "customer_survey_completed",
            null,
            null,
            null,
            "/hr-forms/customer-surveys?customerId=$customer_id",
            [
                "event" => "customer_survey_completed",
                "survey_id" => $survey_id,
                "customer_id" => $customer_id,
                "customer_name" => $customer_name,
                "avg_rating" => $avg_rating
            ]
        );

        if ($created > 0) $count++;
    }

    $stmt->close();
    return $count;
}
