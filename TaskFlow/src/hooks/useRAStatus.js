import { useState, useEffect, useCallback } from "react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

/**
 * Smart hook that determines the full RA state for a given task + current user.
 *
 * Returned `status` values:
 *  - "none"           → no RA exists for this task
 *  - "draft"          → RA exists as draft (only creator sees this)
 *  - "needs_ack"      → RA submitted, current user is assigned but hasn't acknowledged
 *  - "ack_pending"    → current user acknowledged, but others haven't
 *  - "complete"       → all assignees acknowledged, PTW not yet issued
 *  - "ptw_issued"     → PTW has been issued for this RA (visible to everyone)
 *  - "loading"        → fetching
 *  - "error"          → fetch failed
 *
 * Root cause of the original bug:
 *   get_risk_assessments.php requires user_id + is_admin + teams_led to decide
 *   which RAs to return. Without those params regular assigned users got an empty
 *   list → status "none" → button said "Create Risk Assessment".
 *
 *   Fix strategy:
 *   1. Call get_risk_assessments.php WITH full auth params so the backend can
 *      find RAs the user is allowed to see (creator path).
 *   2. If still not found in that list (user is an *assignee*, not the creator),
 *      call get_users_for_ra.php via a task-scoped lookup to detect assignment.
 *   3. Derive final status from both signals.
 *
 * @param {string|number|null} taskId
 * @param {string|number|null} userId
 * @param {object}  authHeaders  — e.g. { Authorization: "Bearer …" }
 * @param {boolean} isAdmin
 * @param {number[]} teamsLed   — array of team IDs the user leads
 */
export function useRAStatus(taskId, userId, authHeaders, isAdmin = false, teamsLed = []) {
  const [status, setStatus] = useState("loading");
  const [ra, setRa] = useState(null);
  const [error, setError] = useState(null);

  // Stable string refs to avoid re-running the effect on every render
  // (authHeaders is a new object reference each render from useAuth)
  const teamsLedKey = teamsLed?.join(",") ?? "";
  const authHeadersKey = JSON.stringify(authHeaders);

  const fetchStatus = useCallback(async () => {
    if (!taskId || !userId) {
      setStatus("none");
      return;
    }
    setStatus("loading");
    setError(null);

    try {
      // ── Step 1: fetch RAs the current user can see (creator / admin / leader) ─
      const params = new URLSearchParams();
      params.append("user_id", userId);
      params.append("is_admin", isAdmin ? 1 : 0);
      if (teamsLedKey) params.append("teams_led", teamsLedKey);
      params.append("task_id", taskId);

      const raRes = await fetch(
        `${BASE_URL}/get_risk_assessments.php?${params.toString()}`,
        { headers: { ...authHeaders } }
      );
      const raData = await raRes.json();
      const list = Array.isArray(raData) ? raData : raData.assessments ?? [];
      let found = list.find((r) => String(r.task_id) === String(taskId));

      // ── Step 2: fallback for assigned users who aren't the creator ────────
      // get_risk_assessments.php hides submitted RAs from regular users,
      // so we hit get_ra_by_task.php which checks RiskAssessmentUsers directly.
      if (!found) {
        try {
          const assignRes = await fetch(
            `${BASE_URL}/get_ra_by_task.php?task_id=${taskId}&user_id=${userId}`,
            { headers: { ...authHeaders } }
          );
          if (assignRes.ok) {
            const assignData = await assignRes.json();
            if (assignData?.success && assignData.ra_id) {
              found = {
                id:      assignData.ra_id,
                task_id: taskId,
                status:  assignData.ra_status ?? "submitted",
                // if backend already told us this user's ack state, skip step 3
                _assignedAck: assignData.has_acknowledged,
                _isAssigned:  assignData.is_assigned,
              };
            }
          }
        } catch {
          // endpoint missing or failed — fall through to "none"
        }
      }

      if (!found) {
        setRa(null);
        setStatus("none");
        return;
      }

      setRa(found);

      if (found.status === "draft") {
        setStatus("draft");
        return;
      }

      // ── PTW already issued — everyone sees the same terminal state ────────
      // RiskAssessments.status enum includes 'ptw_issued'; once set, no further
      // acknowledgment actions are needed for any user.
      if (found.status === "ptw_issued" || found.status === "approved") {
        setStatus("ptw_issued");
        return;
      }

      // ── Step 3: per-user acknowledgment state from RiskAssessmentUsers ──
      // (get_users_for_ra.php now returns has_acknowledged for every user)
      const ackRes = await fetch(
        `${BASE_URL}/get_users_for_ra.php?ra_id=${found.id}`,
        { headers: { ...authHeaders } }
      );
      const ackData = await ackRes.json();
      const assignedUsers = ackData.success ? ackData.users : [];

      const currentUserEntry = assignedUsers.find(
        (u) => String(u.id) === String(userId)
      );

      // has_acknowledged is normalised in get_users_for_ra.php
      // (DB column is `acknowledged`, PHP maps it to `has_acknowledged`)
      const iAcknowledged = !!currentUserEntry?.has_acknowledged;
      const isAssigned    = Boolean(currentUserEntry);

      const allAcknowledged =
        assignedUsers.length > 0 &&
        assignedUsers.every((u) => !!u.has_acknowledged);

      if (allAcknowledged) {
        setStatus("complete");
      } else if (isAssigned && !iAcknowledged) {
        setStatus("needs_ack");
      } else if (iAcknowledged) {
        setStatus("ack_pending");
      } else {
        // RA exists + submitted but this user isn't an assignee
        // (e.g. a project manager viewing) — show read-only pending state
        setStatus("ack_pending");
      }
    } catch (e) {
      console.error("useRAStatus error:", e);
      setError(e.message);
      setStatus("error");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, userId, isAdmin, teamsLedKey, authHeadersKey]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  return { status, ra, error, refetch: fetchStatus };
}