<?php
include_once 'cors.php';
include_once 'db_connection.php';

$data = json_decode(file_get_contents("php://input"), true);
error_log("Received data: " . print_r($data, true));

// Validate minimum fields (removed 'id' from required)
if (!$data || !isset($data["project_id"], $data["responsible_user_id"])) {
    http_response_code(400);
    echo json_encode(["error" => "Missing required fields."]);
    exit;
}

try {
    $id = $data["id"] ?? null;
    $status = $data["status"] ?? "draft";

    $project_id = (int)$data["project_id"];
    $task_id = isset($data["task_id"]) ? (int)$data["task_id"] : null; // NEW
    $type_of_work = $data["type_of_work"] ?? null;
    $task_description = $data["task_description"] ?? null;
    $responsible_user_id = (int)$data["responsible_user_id"];
    $attachment_path = $data["attachment_path"] ?? null;
    $created_by = (int)$data["created_by"];
    $signed = isset($data["signed"]) ? (int)$data["signed"] : 0;
    $signature_data = $data["signature_data"] ?? null;
    $ppe_selected = json_encode($data["ppeRequired"] ?? []);
    $location = $data["location"] ?? null;
    $selectedActivities = $data["selectedActivities"] ?? [];

    if ($id) {
        // === UPDATE EXISTING ===
        $stmt = $conn->prepare("
            UPDATE RiskAssessments SET
                project_id = ?, task_id = ?, type_of_work = ?, task_description = ?,
                responsible_user_id = ?, attachment_path = ?, created_by = ?,
                signed = ?, signature_data = ?, ppe_selected = ?, location = ?, status = ?
            WHERE id = ?
        ");
        if (!$stmt) throw new Exception("Prepare failed: " . $conn->error);

        $stmt->bind_param(
            "iiisisisssssi",
            $project_id,
            $task_id,
            $type_of_work,
            $task_description,
            $responsible_user_id,
            $attachment_path,
            $created_by,
            $signed,
            $signature_data,
            $ppe_selected,
            $location,
            $status,
            $id
        );

        if (!$stmt->execute()) {
            throw new Exception("Execute failed (update): " . $stmt->error);
        }
        $stmt->close();

        $riskAssessmentId = $id;

        // Clear old activities
        $conn->query("DELETE FROM RiskAssessmentActivities WHERE risk_assessment_id = $riskAssessmentId");
    } else {
        // === INSERT NEW ===
        $stmt = $conn->prepare("
            INSERT INTO RiskAssessments (
                project_id, task_id, type_of_work, task_description,
                responsible_user_id, attachment_path, created_by,
                created_at, signed, signature_data, ppe_selected,
                location, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), ?, ?, ?, ?, ?)
        ");
        if (!$stmt) throw new Exception("Prepare failed: " . $conn->error);

        $stmt->bind_param(
            "iiisisisssss",
            $project_id,
            $task_id,
            $type_of_work,
            $task_description,
            $responsible_user_id,
            $attachment_path,
            $created_by,
            $signed,
            $signature_data,
            $ppe_selected,
            $location,
            $status
        );

        if (!$stmt->execute()) {
            throw new Exception("Execute failed (insert): " . $stmt->error);
        }

        $riskAssessmentId = $stmt->insert_id;
        $stmt->close();
    }

    // === Link Activities and Hazards ===
    if (!empty($selectedActivities)) {
        $stmtActivity = $conn->prepare("
            INSERT INTO RiskAssessmentActivities (risk_assessment_id, activity_id, hazard_id)
            VALUES (?, ?, ?)
        ");
        if (!$stmtActivity) throw new Exception("Prepare failed (activity): " . $conn->error);

        foreach ($selectedActivities as $entry) {
            $activityId = (int)($entry["activity_id"] ?? 0);
            $hazardId = isset($entry["hazard_id"]) ? (int)$entry["hazard_id"] : null;

            $stmtActivity->bind_param("iii", $riskAssessmentId, $activityId, $hazardId);
            if (!$stmtActivity->execute()) {
                throw new Exception("Execute failed (activity+hazard): " . $stmtActivity->error);
            }
        }
        $stmtActivity->close();
    }

    // === Final Response ===
    echo json_encode([
        "success" => true,
        "id" => $riskAssessmentId,
        "status" => $status
    ]);

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["error" => "Server error: " . $e->getMessage()]);
    exit;
}
