import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "../../shadcn_components/button";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Simple MultiUserSelect checkbox component inline for quick copy-paste
function MultiUserSelect({ users, selectedUserIds, onChange, label }) {
  function toggleUser(id) {
    if (selectedUserIds.includes(id)) {
      onChange(selectedUserIds.filter(uid => uid !== id));
    } else {
      onChange([...selectedUserIds, id]);
    }
  }

  return (
    <fieldset className="mb-6">
      <legend className="font-semibold mb-2">{label}</legend>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-auto border border-gray-300 rounded-md p-3 bg-gray-50">
        {users.length === 0 && <p className="text-gray-500">No users assigned to this Risk Assessment.</p>}
        {users.map(user => (
          <label
            key={user.id}
            className="inline-flex items-center gap-2 cursor-pointer select-none"
          >
            <input
              type="checkbox"
              checked={selectedUserIds.includes(user.id)}
              onChange={() => toggleUser(user.id)}
              className="checkbox checkbox-sm"
              aria-label={`Assign to ${user.name || user.username}`}
            />
            <span>{user.name || user.username}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function IncidentForm() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { userId, username, authHeaders } = useAuth();

  const ptwId = searchParams.get("ptw_id");

  const [formData, setFormData] = useState({
    ptw_id: ptwId || "",
    ra_id: "",
    task_id: "",
    project_id: "",
    report_date: new Date().toISOString().slice(0, 10),
    reported_by_user_id: userId || "",
    reported_by_username: username || "",
    severity: "Minor",
    description: "",
    status: "Submitted",
    photo_path: "",
    assigned_users: [],
    ppe_worn: "No",
    environment_conditions: "Sunny",
  });

  const [typeOfWorkName, setTypeOfWorkName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [loadingPTW, setLoadingPTW] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [error, setError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [availableUsers, setAvailableUsers] = useState([]);

  // ✅ IMPROVED: Load PTW details with toast notifications
  useEffect(() => {
    if (!ptwId) {
      const errorMsg = "PTW ID missing from URL";
      setError(errorMsg);
      setLoadingPTW(false);
      toast.error(errorMsg);
      return;
    }

    setLoadingPTW(true);
    setError(null);

    fetch(`${BASE_URL}/get_ptw_details.php?id=${ptwId}`, {
      headers: { ...authHeaders },
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Server returned ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (data.success && data.ptw) {
          setFormData((fd) => ({
            ...fd,
            ra_id: data.ptw.risk_assessment_id || "",
            task_id: data.ptw.task_id || "",
            project_id: data.ptw.project_id || "",
          }));
          setTypeOfWorkName(data.ptw.type_of_work_name || "");
          setProjectName(data.ptw.project_name || "");
          setError(null);
          toast.success("PTW details loaded successfully");
        } else {
          const errorMsg = data.error || "Failed to load PTW details";
          setError(errorMsg);
          toast.error(errorMsg);
        }
      })
      .catch((err) => {
        console.error("Error loading PTW details:", err);
        const errorMsg = err.message || "Network error loading PTW details";
        setError(errorMsg);
        toast.error("Failed to load PTW: " + errorMsg);
      })
      .finally(() => {
        setLoadingPTW(false);
      });
  }, [ptwId, authHeaders]);

  // ✅ IMPROVED: Fetch users with toast notifications
  useEffect(() => {
    if (!formData.ra_id) return;

    setLoadingUsers(true);
    
    fetch(`${BASE_URL}/get_users_for_ra.php?ra_id=${formData.ra_id}`, {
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
          setFormData(fd => ({ ...fd, assigned_users: [] }));
          toast.success(`Loaded ${data.users.length} available users`);
        } else {
          const errorMsg = data.error || "Failed to load assigned users";
          setError(errorMsg);
          toast.error(errorMsg);
        }
      })
      .catch((err) => {
        console.error("Error loading users:", err);
        const errorMsg = err.message || "Network error loading assigned users";
        setError(errorMsg);
        toast.error("Failed to load users: " + errorMsg);
      })
      .finally(() => {
        setLoadingUsers(false);
      });
  }, [formData.ra_id, authHeaders]);

  const linkedInfoFields = [
    { label: "PTW No.", name: "ptw_id", value: formData.ptw_id },
    { label: "Risk Assessment ID", name: "ra_id", value: formData.ra_id },
    { label: "Type of Work", name: "type_of_work_name", value: typeOfWorkName },
    { label: "Project Name", name: "project_name", value: projectName },
  ];

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData(fd => ({ ...fd, [name]: value }));
  }

  // ✅ IMPROVED: Add guard clause and better error handling
  async function handleSubmit(e) {
    e.preventDefault();

    // ✅ Guard against double-submission
    if (submitting) return;

    // ✅ Validation
    if (!formData.description.trim()) {
      toast.error("Please provide an incident description");
      return;
    }

    if (formData.assigned_users.length === 0) {
      toast.error("Please select at least one affected person");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    const formPayload = new FormData();

    formPayload.append('ptw_id', formData.ptw_id);
    formPayload.append('ra_id', formData.ra_id);
    formPayload.append('task_id', formData.task_id);
    formPayload.append('project_id', formData.project_id);
    formPayload.append('report_date', formData.report_date);
    formPayload.append('reported_by_user_id', formData.reported_by_user_id);
    formPayload.append('severity', formData.severity);
    formPayload.append('description', formData.description.trim());
    formPayload.append('status', formData.status);
    formPayload.append('ppe_worn', formData.ppe_worn);
    formPayload.append('environment_conditions', formData.environment_conditions);

    if (formData.photoFile) {
      formPayload.append('photo', formData.photoFile);
    }

    formData.assigned_users.forEach((userId) => {
      formPayload.append('assigned_users[]', userId);
    });

    try {
      const response = await fetch(`${BASE_URL}/add_incident.php`, {
        method: 'POST',
        headers: {
          ...authHeaders,
          // Don't set Content-Type for FormData
        },
        body: formPayload,
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const result = await response.json();

      if (result.success) {
        toast.success('Incident reported successfully');
        navigate(`/safety/ptw/${ptwId}`);
      } else {
        const errorMsg = result.error || 'Failed to submit incident report';
        setSubmitError(errorMsg);
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Error submitting incident:", err);
      const errorMsg = err.message || 'Network error submitting incident report';
      setSubmitError(errorMsg);
      toast.error("Failed to submit incident: " + errorMsg);
    } finally {
      setSubmitting(false);
    }
  }

  // ✅ IMPROVED: Better loading state
  if (loadingPTW) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto mb-4"></div>
            <p className="text-gray-600 text-lg">Loading PTW details...</p>
          </div>
        </div>
      </div>
    );
  }

  // ✅ IMPROVED: Better error state with retry
  if (error) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-red-800 mb-2">
            Failed to Load Incident Form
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

  return (
    <section className="max-w-3xl mx-auto p-8 bg-white rounded-lg shadow-lg">
      {/* Back button */}
      <Button
        onClick={() => navigate(-1)}
        variant="outline"
        className="inline-flex items-center gap-2 px-4 py-2 font-semibold text-gray-700 border border-gray-300 rounded-md transition-colors duration-200 hover:bg-gray-100 hover:text-gray-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 shadow-sm select-none mb-6"
        aria-label={t("incident_back")}
        type="button"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true" focusable="false">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        {t("incident_back")}
      </Button>

      <h1 className="text-4xl font-extrabold mb-8 text-gray-900">{t("incident_title")}</h1>

      {/* ✅ Show loading indicator for users */}
      {loadingUsers && (
        <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-blue-700 text-sm">Loading available users...</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-10" aria-label={t("incident_title")}>
        {/* Linked Information */}
        <fieldset disabled className="border border-gray-300 rounded-lg p-6 bg-gray-50">
          <legend className="font-semibold text-xl mb-6 text-gray-700">{t("incident_linked_info")}</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            {linkedInfoFields.map(({ label, name, value }) => (
              <label key={name} className="flex flex-col">
                <span className="text-gray-600 font-medium mb-1">{label}</span>
                <input
                  type="text"
                  name={name}
                  value={value}
                  readOnly
                  className="input input-bordered mt-1 bg-white text-gray-900 cursor-not-allowed"
                  aria-readonly="true"
                />
              </label>
            ))}
          </div>
        </fieldset>

        {/* Reporter Information */}
        <fieldset disabled className="border border-gray-300 rounded-lg p-6 bg-gray-50">
          <legend className="font-semibold text-xl mb-6 text-gray-700">{t("incident_reporter_info")}</legend>
          <label className="flex flex-col mb-6">
            <span className="text-gray-600 font-medium mb-1">{t("incident_report_date")}</span>
            <input
              type="date"
              name="report_date"
              value={formData.report_date}
              onChange={handleChange}
              className="input input-bordered mt-1"
              aria-label={t("incident_report_date")}
              required
            />
          </label>

          <label className="flex flex-col">
            {t("incident_reported_by")}
            <input
              type="text"
              name="reported_by_username"
              value={formData.reported_by_username}
              readOnly
              className="input input-bordered mt-1 bg-white"
              aria-readonly="true"
              aria-label={t("incident_reported_by")}
            />
          </label>
        </fieldset>

        {/* Incident Details */}
        <fieldset className="border border-gray-300 rounded-lg p-6 bg-white max-w-4xl mx-auto">
          <legend className="text-xl font-semibold mb-6 text-gray-700">{t("incident_details")}</legend>

          <MultiUserSelect
            users={availableUsers}
            selectedUserIds={formData.assigned_users}
            onChange={(selected) => setFormData(fd => ({ ...fd, assigned_users: selected }))}
            label={t("incident_affected_people")}
          />

          {/* Severity */}
          <label className="flex flex-col mb-6">
            <span className="text-gray-700 font-medium mb-2">{t("incident_severity")}</span>
            <select
              name="severity"
              value={formData.severity}
              onChange={handleChange}
              className="select select-bordered mt-1 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-md"
              aria-label={t("incident_severity")}
              required
            >
              <option value="" disabled>{t("incident_choose_severity")}</option>
              <option value="Minor">{t("incident_severity_minor")}</option>
              <option value="Moderate">{t("incident_severity_moderate")}</option>
              <option value="Major">{t("incident_severity_major")}</option>
              <option value="Critical">{t("incident_severity_critical")}</option>
            </select>
          </label>

          {/* PPE Worn */}
          <label className="flex flex-col mb-6">
            <span className="text-gray-700 font-medium mb-2">{t("incident_ppe_worn")}</span>
            <select
              name="ppe_worn"
              value={formData.ppe_worn}
              onChange={handleChange}
              className="select select-bordered mt-1 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-md"
              aria-label={t("incident_ppe_worn")}
              required
            >
              <option value="" disabled>{t("incident_choose_option")}</option>
              <option value="Yes">{t("incident_yes")}</option>
              <option value="No">{t("incident_no")}</option>
            </select>
          </label>

          {/* Environment Conditions */}
          <label className="flex flex-col mb-6">
            <span className="text-gray-700 font-medium mb-2">{t("incident_environment_conditions")}</span>
            <select
              name="environment_conditions"
              value={formData.environment_conditions}
              onChange={handleChange}
              className="select select-bordered mt-1 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-md"
              aria-label={t("incident_environment_conditions")}
              required
            >
              <option value="" disabled>{t("incident_choose_environment")}</option>
              <option value="Sunny">{t("incident_env_sunny")}</option>
              <option value="Rain">{t("incident_env_rain")}</option>
              <option value="Poor Lighting">{t("incident_env_poor_lighting")}</option>
              <option value="Slippery Surface">{t("incident_env_slippery")}</option>
              <option value="Other">{t("incident_env_other")}</option>
            </select>
          </label>

          {/* Description */}
          <label className="flex flex-col mb-6">
            <span className="text-gray-700 font-medium mb-2">{t("incident_description")}</span>
            <textarea
              name="description"
              rows={6}
              value={formData.description}
              onChange={handleChange}
              required
              placeholder={t("incident_description_placeholder")}
              aria-label={t("incident_description")}
              className="textarea textarea-bordered mt-1 resize-y focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-md"
            />
          </label>

          {/* Photo Upload */}
          <label className="flex flex-col mb-4">
            <span className="text-gray-700 font-medium mb-2">{t("incident_photo_optional")}</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFormData(fd => ({ ...fd, photoFile: e.target.files[0] }))}
              className="mt-1 focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-md"
              aria-label={t("incident_photo_optional")}
            />
          </label>
        </fieldset>

        {/* ✅ Show submit error */}
        {submitError && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-700 font-semibold">{submitError}</p>
          </div>
        )}

        {/* Submit Button */}
        <Button
          type="submit"
          disabled={submitting || loadingUsers}
          className="w-full py-4 text-xl font-semibold"
        >
          {submitting ? t("incident_submitting") : t("incident_submit")}
        </Button>
      </form>
    </section>
  );
}