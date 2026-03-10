import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "../../shadcn_components/button";
import { Calendar, User, Clipboard, FileText, AlertCircle, ArrowLeft } from "lucide-react";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ViewInvestigation() {
  const { t } = useTranslation();
  const { incident_id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  useEffect(() => {
    fetch(`${BASE_URL}/get_investigation.php?incident_id=${incident_id}`)
      .then(res => res.json())
      .then(res => {
        if (res.success) setData(res);
        else setError(res.error || "Failed to load investigation");
        setLoading(false);
      })
      .catch(() => {
        setError("Network error while fetching investigation");
        setLoading(false);
      });
  }, [incident_id]);

  if (loading) return <p className="text-center py-10 text-gray-500 text-lg animate-pulse">Loading investigation...</p>;
  if (error) return <p className="text-center py-10 text-red-600 text-lg font-semibold">{error}</p>;
  if (!data) return null;

  const { incident, assigned_users, investigation } = data;

  const unsafeConditions = (() => {
  try {
    if (!investigation.unsafe_conditions) return [];
    return Array.isArray(investigation.unsafe_conditions)
      ? investigation.unsafe_conditions
      : JSON.parse(investigation.unsafe_conditions);
  } catch {
    return [];
  }
})();

return (
  <section className="max-w-5xl mx-auto p-6 space-y-8">

<Button
  variant="ghost"
  size="sm"
  onClick={() => window.history.back()}
  className="mb-4 sm:mb-6 hover:bg-gray-100"
>
  <ArrowLeft className="h-4 w-4 mr-2" />
  Back to Safety Dashboard
</Button>

    {/* Header */}
    <h1 className="text-4xl font-extrabold text-gray-900 text-center mb-6 tracking-tight">
      {t("investigation_for_incident")} #{incident.incident_id}
    </h1>

    {/* PTW & Reporter Info */}
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      <div className="bg-gray-50 p-6 rounded-xl shadow-md space-y-3">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <Clipboard className="w-5 h-5" /> {t("ptw_project_info")}
        </h2>
        <p><span className="font-medium">{t("ptw_id")}:</span> {incident.ptw_id}</p>
        <p><span className="font-medium">{t("project")}:</span> {incident.project_name || "-"}</p>
        <p><span className="font-medium">{t("type_of_work")}:</span> {incident.type_of_work_name || "-"}</p>
      </div>

      <div className="bg-gray-50 p-6 rounded-xl shadow-md space-y-3">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <User className="w-5 h-5" /> {t("reported_by")}
        </h2>
        <p><span className="font-medium">{t("user")}:</span> {incident.reported_by_username}</p>
        <p><span className="font-medium">{t("date")}:</span> {incident.report_date}</p>
        <p><span className="font-medium">{t("severity")}:</span> {incident.severity}</p>
      </div>
    </div>

    {/* Assigned Users */}
    <div className="bg-gray-50 p-6 rounded-xl shadow-md">
      <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
        <User className="w-5 h-5" /> {t("affected_people")}
      </h2>
      {assigned_users.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {assigned_users.map(user => (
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
    <div className="bg-gray-50 p-6 rounded-xl shadow-md space-y-3">
      <h2 className="text-xl font-semibold flex items-center gap-2">
        <AlertCircle className="w-5 h-5" /> {t("incident_details")}
      </h2>
      <p><span className="font-medium">{t("description")}:</span> {incident.description}</p>
      <p><span className="font-medium">{t("ppe_worn")}:</span> {incident.ppe_worn}</p>
      <p><span className="font-medium">{t("environment_conditions")}:</span> {incident.environment_conditions}</p>
    </div>

    {/* Investigation Details */}
    <div className="bg-gray-50 p-6 rounded-2xl shadow-lg space-y-6">
      <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
        <FileText className="w-6 h-6" /> {t("investigation_root_cause")}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Root Cause Card */}
        <div className="bg-white p-6 rounded-xl shadow-md space-y-4">
          <h3 className="text-xl font-semibold flex items-center gap-2">
            <AlertCircle className="w-5 h-5" /> {t("root_cause")}
          </h3>
          <p><strong>{t("immediate_causes")}:</strong> {investigation.immediate_causes || t("not_submitted")}</p>
          <p><strong>{t("underlying_causes")}:</strong> {investigation.underlying_causes || t("not_submitted")}</p>
          <p><strong>{t("unsafe_conditions")}:</strong> {unsafeConditions.length > 0 ? unsafeConditions.join(", ") : t("not_submitted")}</p>
        </div>

        {/* Actions Card */}
        <div className="bg-white p-6 rounded-xl shadow-md space-y-4">
          <h3 className="text-xl font-semibold flex items-center gap-2">
            <Clipboard className="w-5 h-5" /> {t("actions")}
          </h3>
          <p><strong>{t("corrective_action")}:</strong> {investigation.corrective_action || t("not_submitted")}</p>
          <p><strong>{t("preventive_action")}:</strong> {investigation.preventive_action || t("not_submitted")}</p>
        </div>

        {/* Responsibility Card */}
        <div className="bg-white p-6 rounded-xl shadow-md space-y-4">
          <h3 className="text-xl font-semibold flex items-center gap-2">
            <User className="w-5 h-5" /> {t("responsibility")}
          </h3>
          <p><strong>{t("responsible_person")}:</strong> {investigation?.responsible_person_name || t("not_assigned")}</p>
          <p><strong>{t("action_deadline")}:</strong> {investigation?.action_deadline || t("not_set")}</p>
          <p><strong>{t("reviewed_by")}:</strong> {investigation?.reviewed_by_name || "-"}</p>
          <p><strong>{t("reviewer_signature")}:</strong> {investigation?.reviewer_signature || "-"}</p>
        </div>

        {/* Attachments Card */}
        <div className="bg-white p-6 rounded-xl shadow-md space-y-4">
          <h3 className="text-xl font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5" /> {t("attachments")}
          </h3>
          <p>{investigation.final_uploads || "-"}</p>
        </div>
      </div>
    </div>

  </section>
);

}
