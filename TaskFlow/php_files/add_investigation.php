<?php
// add_investigation.php
ini_set('display_errors', 1);
ini_set('display_startup_errors', 1);
error_reporting(E_ALL);

require_once 'cors.php';
require_once 'db_connection.php';

header('Content-Type: application/json; charset=utf-8');

// Wrap everything in a transaction for atomicity
$conn->begin_transaction();

try {
    // --- 1. Get POST data ---
    $data = json_decode(file_get_contents('php://input'), true);

    if (!$data || !isset($data['incident_id'])) {
        throw new Exception('Missing incident_id or data');
    }

    // Sanitize & assign variables
    $incident_id           = intval($data['incident_id']);
    $immediate_causes      = $data['immediate_causes'] ?? null;
    $underlying_causes     = $data['underlying_causes'] ?? null;
    $unsafe_conditions     = isset($data['unsafe_conditions']) ? json_encode($data['unsafe_conditions']) : null;
    $root_cause_summary    = $data['root_cause_summary'] ?? null;
    $corrective_action     = $data['corrective_action'] ?? null;
    $preventive_action     = $data['preventive_action'] ?? null;
    $responsible_person_id = isset($data['responsible_person_id']) ? intval($data['responsible_person_id']) : null;
    $action_deadline       = $data['action_deadline'] ?? null;
    $reviewed_by_id        = isset($data['reviewed_by_id']) ? intval($data['reviewed_by_id']) : null;
    $reviewer_signature    = $data['reviewer_signature'] ?? null;
    $final_uploads         = isset($data['final_uploads']) ? json_encode($data['final_uploads']) : null;

    // --- 2. Insert into incident_investigation ---
    $stmt = $conn->prepare("
        INSERT INTO incident_investigation (
            incident_id,
            immediate_causes,
            underlying_causes,
            unsafe_conditions,
            corrective_action,
            preventive_action,
            responsible_person_id,
            action_deadline,
            reviewed_by_id,
            reviewer_signature,
            final_uploads
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    if (!$stmt) {
        throw new Exception("Prepare failed (investigation insert): " . $conn->error);
    }

    $stmt->bind_param(
        "issssssisss",
        $incident_id,
        $immediate_causes,
        $underlying_causes,
        $unsafe_conditions,
        $corrective_action,
        $preventive_action,
        $responsible_person_id,
        $action_deadline,
        $reviewed_by_id,
        $reviewer_signature,
        $final_uploads
    );

    if (!$stmt->execute()) {
        throw new Exception("Execute failed (investigation insert): " . $stmt->error);
    }
    $investigation_id = $conn->insert_id;
    $stmt->close();

    // --- 3. Update incident status ---
    $update = $conn->prepare("UPDATE Incidents SET status = 'Under Review' WHERE incident_id = ?");
    if ($update) {
        $update->bind_param("i", $incident_id);
        if (!$update->execute()) {
            throw new Exception("Execute failed (incident status update): " . $update->error);
        }
        $update->close();
    }

    // --- 4. Get project_id from Incidents ---
    $stmt = $conn->prepare("SELECT project_id FROM Incidents WHERE incident_id = ?");
    $stmt->bind_param("i", $incident_id);
    $stmt->execute();
    $stmt->bind_result($project_id);
    $stmt->fetch();
    $stmt->close();
    if (!$project_id) {
        throw new Exception("No project_id found for incident_id $incident_id");
    }

    // --- 5. Get responsible person’s team_id ---
    $stmt = $conn->prepare("SELECT team_id FROM UserTeams WHERE user_id = ? LIMIT 1");
    $stmt->bind_param("i", $responsible_person_id);
    $stmt->execute();
    $stmt->bind_result($team_id);
    $stmt->fetch();
    $stmt->close();
    if (!$team_id) {
        throw new Exception("Responsible person (ID: $responsible_person_id) not assigned to any team");
    }

    // --- 6. Resolve team name ---
    $stmt = $conn->prepare("SELECT name FROM Teams WHERE id = ?");
    $stmt->bind_param("i", $team_id);
    $stmt->execute();
    $stmt->bind_result($team_name);
    $stmt->fetch();
    $stmt->close();
    if (!$team_name) {
        throw new Exception("No team found for team_id $team_id");
    }

    // --- 7. Pick correct template name ---
    if (stripos($team_name, 'mechanical') !== false) {
        $templateName = "Mechanical Incident";
    } elseif (stripos($team_name, 'electrical') !== false) {
        $templateName = "Electrical Incident";
    } else {
        throw new Exception("Team $team_name not recognized as Mechanical or Electrical");
    }

    // --- 8. Get template_id ---
    $stmt = $conn->prepare("SELECT id FROM TaskTemplates WHERE name = ? AND team_id = ? LIMIT 1");
    $stmt->bind_param("si", $templateName, $team_id);
    $stmt->execute();
    $stmt->bind_result($template_id);
    $stmt->fetch();
    $stmt->close();
    if (!$template_id) {
        throw new Exception("No task template found for $templateName under team_id $team_id");
    }

    // --- 9. Insert tasks (Corrective + Preventive) ---
    $taskInsert = $conn->prepare("
        INSERT INTO Tasks (
            template_id, project_id, title, description, status, 
            assigned_to_user_id, created_by_user_id, start_date, due_date
        ) VALUES (?, ?, ?, ?, 'Completed', ?, ?, CURDATE(), ?)
    ");
    if (!$taskInsert) {
        throw new Exception("Prepare failed (task insert): " . $conn->error);
    }

    // For created_by_user_id, we can fall back to responsible_person_id if session user not available
    $created_by_user_id = $responsible_person_id; 

    // Corrective Action Task
    if (!empty($corrective_action)) {
        $title = "Corrective Action";
        $desc  = $corrective_action;
        $taskInsert->bind_param("iissiis",
            $template_id,
            $project_id,
            $title,
            $desc,
            $responsible_person_id,
            $created_by_user_id,
            $action_deadline
        );
        if (!$taskInsert->execute()) {
            throw new Exception("Execute failed (corrective task insert): " . $taskInsert->error);
        }
    }

    // Preventive Action Task
    if (!empty($preventive_action)) {
        $title = "Preventive Action";
        $desc  = $preventive_action;
        $taskInsert->bind_param("iissiis",
            $template_id,
            $project_id,
            $title,
            $desc,
            $responsible_person_id,
            $created_by_user_id,
            $action_deadline
        );
        if (!$taskInsert->execute()) {
            throw new Exception("Execute failed (preventive task insert): " . $taskInsert->error);
        }
    }

    $taskInsert->close();

    // --- 10. Commit transaction ---
    $conn->commit();

    echo json_encode([
        'success' => true,
        'message' => 'Investigation and tasks saved successfully',
        'investigation_id' => $investigation_id
    ]);

} catch (Exception $e) {
    $conn->rollback();
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
} finally {
    $conn->close();
}
