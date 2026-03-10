import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/shadcn_components/button";
import { ArrowLeft } from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;


export default function RiskAssessmentReportAdminView() {
  const { t } = useTranslation(); 
  const { risk_assessment_id, report_id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!risk_assessment_id || !report_id) return;

    fetch(
      `${BASE_URL}/get_report_view.php?risk_assessment_id=${risk_assessment_id}&report_id=${report_id}`
    )
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch report");
        return res.json();
      })
      .then((json) => {
        setData(json);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [risk_assessment_id, report_id]);

  if (loading) return <div className="p-4">Loading report data...</div>;
  if (error) return <div className="p-4 text-red-600">Error: {error}</div>;
  if (!data) return <div className="p-4">No data found.</div>;

  const { riskAssessment, activities, acknowledgmentData } = data;

  if (!acknowledgmentData) {
    return <div className="p-4">No acknowledgment data found for this report.</div>;
  }

  const ackData = acknowledgmentData.acknowledgment_data || {};
  const sectionAck = ackData.acknowledgment || {};
  const hazardAck = ackData.hazardAcknowledgments || {};
  const ppeAck = ackData.ppeAcknowledgments || {};

return (
  <div className="max-w-4xl mx-auto p-6 space-y-8">
    {/* Back Button */}
    <Button
      variant="ghost"
      size="sm"
      onClick={() => window.history.back()}
      className="mb-4 sm:mb-6 hover:bg-gray-100"
    >
      <ArrowLeft className="h-4 w-4 mr-2" />
      Back to Submissions
    </Button>

    <h1 className="text-3xl font-bold mb-4">
      {t("risk_assessment_report")} #{acknowledgmentData.id}
    </h1>

    {/* Basic Info */}
    <section className="mb-8">
      <h2 className="text-xl font-semibold mb-2">{t("details_title")}</h2>
      <p><strong>{t("type_of_work")}:</strong> {riskAssessment.type_of_work_name}</p>
      <p><strong>{t("location")}:</strong> {riskAssessment.location}</p>
      <p><strong>{t("submitted_by")}:</strong> {acknowledgmentData.username}</p>
      <p><strong>{t("submitted_at")}:</strong> {new Date(acknowledgmentData.submitted_at).toLocaleString()}</p>
    </section>

    {/* PPE Acknowledgment */}
    <section className="mb-8">
      <h2 className="text-xl font-semibold mb-3">{t("ppe_title")}</h2>
      <ul className="list-disc ml-6 space-y-2">
        {(riskAssessment.ppe_selected || []).map((item, i) => {
          const ppeItem = ppeAck[item] || {};
          const acknowledged = ppeItem.acknowledged === true;
          const comment = ppeItem.comment || "";

          return (
            <li key={i} className="flex flex-col">
              <span className="flex items-center gap-2 font-medium">
                {acknowledged ? (
                  <span className="text-green-600 font-bold">✔️</span>
                ) : (
                  <span className="text-red-600 font-bold">❌</span>
                )}
                {item}
              </span>
              {!acknowledged && (
                <p className="ml-6 text-sm italic text-red-700">
                  {comment ? `${t("comment")}: ${comment}` : t("no_comment_provided")}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>

    {/* Activities & Hazards (Only 1 hazard per activity) */}
    <section>
      <h2 className="text-xl font-semibold mb-4">{t("activities_title")}</h2>
      {activities.length === 0 && <p>{t("no_activities_found")}</p>}
      {activities.map((activity) => {
        const hazard = activity.hazard;
        if (!hazard) {
          return (
            <div key={activity.activity_id} className="mb-6 border p-4 rounded shadow-sm bg-gray-50">
              <h3 className="text-lg font-semibold mb-2">{activity.activity_name}</h3>
              <p className="italic text-gray-500">{t("no_hazard_linked")}</p>
            </div>
          );
        }

        const hazardData = hazardAck[hazard.id] || {};
        const isAck = hazardData.acknowledged === true;
        const comment = hazardData.comment || "";

        return (
          <div key={activity.activity_id} className="mb-6 border p-4 rounded shadow-sm bg-gray-50">
            <h3 className="text-lg font-semibold mb-3">{activity.activity_name}</h3>
            <div className="border p-3 rounded bg-white shadow-sm">
              <div className="flex justify-between items-center mb-2">
                <strong className="text-red-700">⚠️ {t("hazard")}: {hazard.name}</strong>
                <span className="font-bold text-lg">
                  {isAck ? (
                    <span className="text-green-600">✔️</span>
                  ) : (
                    <span className="text-red-600">❌</span>
                  )}
                </span>
              </div>
              {!isAck && (
                <p className="mb-2 ml-4 italic text-red-700">
                  {comment ? `${t("comment")}: ${comment}` : t("no_comment_provided")}
                </p>
              )}
              <p><strong>{t("severity")}:</strong> {hazard.severity}</p>
              <p><strong>{t("likelihood")}:</strong> {hazard.likelihood}</p>
              <p><strong>{t("risk_level")}:</strong> {hazard.risk_level}</p>
              <p><strong>{t("control_measures")}:</strong> {hazard.control_measures}</p>
              {hazard.additional_control_measures && (
                <p><strong>{t("additional_controls")}:</strong> {hazard.additional_control_measures}</p>
              )}
            </div>
          </div>
        );
      })}
    </section>
  </div>
);

}