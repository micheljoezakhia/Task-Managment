import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "../../shadcn_components/button";
import { Input } from "../../shadcn_components/input";
import { Textarea } from "../../shadcn_components/textarea";
import { Calendar, User, MapPin, AlertCircle, Clipboard, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ViewIncident() {
  const { t } = useTranslation();
  const { incident_id } = useParams();
  const navigate = useNavigate();
  const { userId, username, authHeaders } = useAuth();
  
  const [availableUsers, setAvailableUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userError, setUserError] = useState(null);
  
  const [incident, setIncident] = useState(null);
  const [investigation, setInvestigation] = useState({});
  const [assignedUsers, setAssignedUsers] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // ✅ IMPROVED: Fetch users for RA with toast notifications
  useEffect(() => {
    if (!incident?.ra_id) return;

    setLoadingUsers(true);
    setUserError(null);

    fetch(`${BASE_URL}/get_users_for_ra.php?ra_id=${incident.ra_id}`, {
      headers: { ...authHeaders },
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Server returned ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (data.success) {
          setAvailableUsers(data.users);
          toast.success(`Loaded ${data.users.length} available users`);
        } else {
          const errorMsg = data.error || "Failed to load users";
          setUserError(errorMsg);
          toast.error(errorMsg);
        }
      })
      .catch((err) => {
        console.error("Error loading users:", err);
        const errorMsg = err.message || "Network error loading users";
        setUserError(errorMsg);
        toast.error("Failed to load users: " + errorMsg);
      })
      .finally(() => {
        setLoadingUsers(false);
      });
  }, [incident?.ra_id, authHeaders]);

  // ✅ IMPROVED: Fetch incident with toast notifications
  useEffect(() => {
    if (!incident_id) {
      const errorMsg = "Incident ID missing from URL";
      setError(errorMsg);
      setLoading(false);
      toast.error(errorMsg);
      return;
    }

    async function fetchIncident() {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(`${BASE_URL}/get_incident.php?incident_id=${incident_id}`, {
          headers: { ...authHeaders },
        });

        if (!res.ok) {
          throw new Error(`Server returned ${res.status}`);
        }

        const data = await res.json();

        if (data.success) {
          setIncident(data.incident);
          setInvestigation(data.incident.investigation || {});
          setAssignedUsers(data.assigned_users || []);
          setError(null);
          toast.success("Incident loaded successfully");
        } else {
          const errorMsg = data.error || "Failed to load incident";
          setError(errorMsg);
          toast.error(errorMsg);
        }
      } catch (err) {
        console.error("Error fetching incident:", err);
        const errorMsg = err.message || "Network error while fetching incident";
        setError(errorMsg);
        toast.error("Failed to load incident: " + errorMsg);
      } finally {
        setLoading(false);
      }
    }

    fetchIncident();
  }, [incident_id, authHeaders]);

  // Handle input changes for investigation
  const handleChange = (e) => {
    const { name, value } = e.target;
    setInvestigation(prev => ({ ...prev, [name]: value }));
  };

  // ✅ IMPROVED: Save investigation with guard clause and toast
  const handleSave = async () => {
    // ✅ Guard against double-submission
    if (saving) return;

    // ✅ Validation
    if (!investigation.corrective_action?.trim() && !investigation.preventive_action?.trim()) {
      toast.error("Please provide at least one corrective or preventive action");
      return;
    }

    if (!investigation.responsible_person_id) {
      toast.error("Please select a responsible person");
      return;
    }

    setSaving(true);

    try {
      const res = await fetch(`${BASE_URL}/add_investigation.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders,
        },
        body: JSON.stringify({
          incident_id: incident.incident_id,
          ...investigation,
          reviewed_by_id: userId,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const data = await res.json();

      if (data.success) {
        toast.success("Investigation saved successfully!");
        // Optionally refresh the data
        // window.location.reload();
      } else {
        const errorMsg = data.error || "Failed to save investigation";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Error saving investigation:", err);
      const errorMsg = err.message || "Network error while saving investigation";
      toast.error("Failed to save: " + errorMsg);
    } finally {
      setSaving(false);
    }
  };

  // ✅ IMPROVED: Better loading state
  if (loading) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
            <p className="text-gray-600 text-lg">Loading incident...</p>
          </div>
        </div>
      </div>
    );
  }

  // ✅ IMPROVED: Better error state with retry
  if (error) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-red-800 mb-2">
            Failed to Load Incident
          </h3>
          <p className="text-red-700 mb-4">{error}</p>
          <div className="flex gap-3">
            <Button onClick={() => window.location.reload()} variant="outline">
              Retry
            </Button>
            <Button onClick={() => navigate("/safety")} variant="outline">
              Go Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ✅ DATA VALIDATION
  if (!incident) {
    return (
      <div className="max-w-5xl mx-auto p-6">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <p className="text-yellow-800 font-medium">No incident data available</p>
          <Button onClick={() => navigate("/safety")} variant="outline" className="mt-4">
            Go Back
          </Button>
        </div>
      </div>
    );
  }

  return (
    <section className="max-w-5xl mx-auto p-6 space-y-8">
      {/* Back Button */}
      <Button 
        onClick={() => navigate(-1)} 
        variant="outline" 
        className="px-5 py-2 font-semibold hover:scale-105 transition-transform"
      >
        &larr; {t("back")}
      </Button>

      {/* Incident Header */}
      <h1 className="text-4xl font-extrabold text-gray-900 text-center mb-6 tracking-tight">
        {t("incident_details")} #{incident.incident_id}
      </h1>

      {/* PTW & Reporter Info */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="bg-gradient-to-r from-purple-50 via-purple-100 to-purple-50 p-6 rounded-xl shadow-xl space-y-3">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <Clipboard className="w-5 h-5" /> {t("ptw_project_info")}
          </h2>
          <p><span className="font-medium">{t("ptw_id")}:</span> {incident.ptw_id}</p>
          <p><span className="font-medium">{t("ra_id")}:</span> {incident.ra_id}</p>
          <p><span className="font-medium">{t("project")}:</span> {incident.project_name || "-"}</p>
          <p><span className="font-medium">{t("type_of_work")}:</span> {incident.type_of_work_name || "-"}</p>
        </div>
        <div className="bg-amber-50 p-6 rounded-xl shadow-xl space-y-3">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <User className="w-5 h-5" /> {t("reported_by")}
          </h2>
          <p><span className="font-medium">{t("user")}:</span> {incident.reported_by_username}</p>
          <p><span className="font-medium">{t("date")}:</span> {incident.report_date}</p>
          <p className="flex items-center gap-2">
            <span className="font-medium">{t("severity")}:</span>
            <span className="px-2 py-1 rounded-full bg-purple-200 text-purple-900 font-medium text-sm">{incident.severity}</span>
          </p>
        </div>
      </div>

      {/* Assigned Users */}
      <div className="bg-gray-50 p-6 rounded-xl shadow-xl">
        <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
          <User className="w-5 h-5" /> {t("affected_people")}
        </h2>
        {assignedUsers.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {assignedUsers.map(user => (
              <span key={user.id} className="px-3 py-1 bg-gray-200 rounded-full text-gray-800 text-sm font-medium">
                {user.username}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-gray-500">{t("no_users_assigned")}</p>
        )}
      </div>

      {/* Incident Details */}
      <div className="bg-gradient-to-r from-pink-50 via-pink-100 to-pink-50 p-6 rounded-xl shadow-xl space-y-3">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <AlertCircle className="w-5 h-5" /> {t("incident_details")}
        </h2>
        <p><span className="font-medium">{t("description")}:</span> {incident.description}</p>
        <p><span className="font-medium">{t("ppe_worn")}:</span> {incident.ppe_worn}</p>
        <p><span className="font-medium">{t("environment_conditions")}:</span> {incident.environment_conditions}</p>
      </div>

      {/* ✅ Loading indicator for users */}
      {loadingUsers && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <p className="text-blue-700 text-sm">Loading available users...</p>
        </div>
      )}

      {/* Investigation & Root Cause */}
      <div className="bg-gradient-to-r from-green-50 via-green-100 to-green-50 p-6 rounded-2xl shadow-xl space-y-8">
        <h2 className="text-3xl font-extrabold text-gray-900 flex items-center gap-3">
          <AlertCircle className="w-6 h-6 text-green-700" /> {t("investigation_root_cause")}
        </h2>

        {/* Root Cause Analysis */}
        <div className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow space-y-6">
          <h3 className="text-2xl font-bold text-green-800 flex items-center gap-2">
            <AlertCircle className="w-5 h-5" /> {t("root_cause_analysis")}
          </h3>

          {/* Immediate Causes */}
          <div className="space-y-1">
            <label htmlFor="immediate_causes" className="font-semibold text-gray-700">{t("immediate_causes")}</label>
            <Textarea
              id="immediate_causes"
              name="immediate_causes"
              value={investigation.immediate_causes || ""}
              onChange={handleChange}
              placeholder={t("immediate_causes_placeholder")}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-gray-50"
              rows={4}
            />
          </div>

          {/* Underlying Causes */}
          <div className="space-y-1">
            <label htmlFor="underlying_causes" className="font-semibold text-gray-700">{t("underlying_causes")}</label>
            <Textarea
              id="underlying_causes"
              name="underlying_causes"
              value={investigation.underlying_causes || ""}
              onChange={handleChange}
              placeholder={t("underlying_causes_placeholder")}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-gray-50"
              rows={4}
            />
          </div>

          {/* Unsafe Conditions */}
          <div className="space-y-4">
            <span className="font-semibold text-gray-800 text-lg block">{t("unsafe_conditions")}</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {[
                "Lack of PPE",
                "Incorrect Procedure",
                "Equipment Failure",
                "Inadequate Training",
                "Poor Housekeeping",
                "Other"
              ].map(condition => (
                <label
                  key={condition}
                  className="flex items-center gap-3 p-2 border rounded-lg cursor-pointer hover:bg-green-50 transition-colors"
                >
                  <input
                    type="checkbox"
                    value={condition}
                    checked={investigation.unsafe_conditions?.includes(condition) || false}
                    onChange={e => {
                      const updated = investigation.unsafe_conditions ? [...investigation.unsafe_conditions] : [];
                      if (e.target.checked) updated.push(condition);
                      else updated.splice(updated.indexOf(condition), 1);
                      setInvestigation(prev => ({ ...prev, unsafe_conditions: updated }));
                    }}
                    className="w-5 h-5 text-green-600 border-gray-300 rounded focus:ring-2 focus:ring-green-400"
                  />
                  <span className="text-gray-700 font-medium">{condition}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Corrective & Preventive Actions */}
        <div className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow space-y-6">
          <h3 className="text-2xl font-bold text-green-700 flex items-center gap-2">
            <Clipboard className="w-5 h-5" /> {t("corrective_preventive_actions")}
          </h3>

          {/* Corrective Action */}
          <div className="space-y-1">
            <label htmlFor="corrective_action" className="font-semibold text-gray-700">{t("corrective_action")}</label>
            <Textarea
              id="corrective_action"
              name="corrective_action"
              value={investigation.corrective_action || ""}
              onChange={handleChange}
              placeholder={t("corrective_action_placeholder")}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
              rows={4}
            />
          </div>

          {/* Preventive Action */}
          <div className="space-y-1">
            <label htmlFor="preventive_action" className="font-semibold text-gray-700">{t("preventive_action")}</label>
            <Textarea
              id="preventive_action"
              name="preventive_action"
              value={investigation.preventive_action || ""}
              onChange={handleChange}
              placeholder={t("preventive_action_placeholder")}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
              rows={4}
            />
          </div>

          {/* Responsible Person */}
          <div className="space-y-1">
            <label htmlFor="responsible_person_id" className="font-semibold text-gray-700">{t("responsible_person")}</label>
            <select
              id="responsible_person_id"
              name="responsible_person_id"
              value={investigation.responsible_person_id || ""}
              onChange={handleChange}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
              disabled={loadingUsers || availableUsers.length === 0}
            >
              <option value="">{t("select_responsible_person")}</option>
              {availableUsers.map(user => (
                <option key={user.id} value={user.id}>{user.username}</option>
              ))}
            </select>

            {loadingUsers && <p className="text-gray-500 text-sm mt-1">{t("loading_users")}</p>}
            {userError && <p className="text-red-600 text-sm mt-1">{userError}</p>}
          </div>

          {/* Action Deadline */}
          <div className="space-y-1">
            <label htmlFor="action_deadline" className="font-semibold text-gray-700">{t("action_deadline")}</label>
            <input
              type="date"
              id="action_deadline"
              name="action_deadline"
              value={investigation.action_deadline || ""}
              onChange={handleChange}
              className="w-full p-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
            />
          </div>
        </div>

        {/* Review & Approval */}
        <div className="bg-white p-6 rounded-2xl shadow-lg hover:shadow-xl transition-shadow space-y-6">
          <h3 className="text-2xl font-bold text-green-700 flex items-center gap-2">
            <User className="w-6 h-6" /> {t("review_approval")}
          </h3>

          {/* Reviewed By */}
          <div className="space-y-2">
            <label htmlFor="reviewed_by_id" className="font-semibold text-gray-700">{t("reviewed_by")}</label>
            <input
              type="text"
              id="reviewed_by_id"
              name="reviewed_by_id"
              value={username || ""}
              readOnly
              className="w-full p-3 border rounded-xl bg-gray-100 cursor-not-allowed shadow-sm"
            />
          </div>

          {/* Reviewer Signature */}
          <div className="space-y-2">
            <label htmlFor="reviewer_signature" className="font-semibold text-gray-700">{t("reviewer_signature")}</label>
            <input
              type="text"
              id="reviewer_signature"
              name="reviewer_signature"
              value={investigation.reviewer_signature || ""}
              onChange={handleChange}
              placeholder={t("reviewer_signature")}
              className="w-full p-3 border rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-gray-50 shadow-sm hover:shadow-md transition-shadow"
            />
          </div>
        </div>

        {/* Final Attachments */}
        <div className="bg-white p-6 rounded-xl shadow-md hover:shadow-lg transition-shadow space-y-4">
          <h3 className="font-semibold text-xl flex items-center gap-2 text-green-800">
            <FileText className="w-5 h-5" /> {t("final_attachments")}
          </h3>
          <Input
            type="text"
            name="final_uploads"
            label={t("upload_files")}
            value={investigation.final_uploads || ""}
            onChange={handleChange}
            className="bg-gray-50"
          />
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <Button
            onClick={handleSave}
            disabled={saving || loadingUsers}
            className="px-6 py-2 font-semibold bg-green-600 text-white hover:bg-green-700 transition-colors"
          >
            {saving ? t("saving") : t("save_investigation")}
          </Button>
        </div>
      </div>
    </section>
  );
}