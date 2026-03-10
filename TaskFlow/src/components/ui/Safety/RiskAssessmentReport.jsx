import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent } from "../shadcn_components/card";
import { Checkbox } from "../shadcn_components/checkbox";
import { Button } from "../shadcn_components/button";
import { Separator } from "../shadcn_components/separator";
import { useAuth } from "@/hooks/useAuth";
import { Printer, FileText, Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast

 } from "sonner";
const BASE_URL = import.meta.env.VITE_API_BASE_URL;


const RiskAssessmentReport = () => {
  const { t } = useTranslation();
  const { i18n } = useTranslation();
  const ppeOptions = [
    "Helmet with Chin Strap",
    "Safety Shoes",
    "Gloves",
    "Harness",
    "Eye Protection",
    "Insulated Gloves",
    "Face Shield",
    "Arc-Rated Gloves",
    "Fire-Resistant Gloves",
    "Hi-Visibility Vest",
    "Respirator",
    "Cut-Resistant Gloves",
  ];

const Section = ({ title, content, checked, onCheck }) => (
  <section className="mb-6 border p-4 rounded-md shadow-sm">
    <div className="flex justify-between items-center mb-3">
      <h3 className="text-xl font-semibold">{title}</h3>
      {onCheck && (
        <input type="checkbox" checked={checked} onChange={onCheck} />
      )}
    </div>
    <div>{content}</div>
  </section>
);

  const handlePrint = () => {
    window.print();
  };

  const navigate = useNavigate();
  const { id } = useParams();
  const [data, setData] = useState(null);
  const { userId } = useAuth();

  const [acknowledgment, setAcknowledgment] = useState({
    generalInfo: false,
    taskDetails: false,
    riskEvaluation: false,
    controlMeasures: false,
    ppeRequired: false,
    emergencyPreparedness: false,
    generalPlan: false,
  });

  const [acknowledgedHazards, setAcknowledgedHazards] = useState({});
  const [hazardComments, setHazardComments] = useState({});
  const [ppeAcknowledgments, setPpeAcknowledgments] = useState({});
  const [ppeComments, setPpeComments] = useState({});
  const [generalPlanComment, setGeneralPlanComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) {
      console.warn("No ID provided in URL params.");
      return;
    }

    fetch(`${BASE_URL}/get_risk_assessment_details.php?id=${id}`)
      .then((res) => res.json())
      .then((resData) => {
        if (!resData.riskAssessment) {
          console.error("No riskAssessment found in response.");
          return;
        }

        const ra = resData.riskAssessment;

        const transformed = {
          generalInfo: {
            location: ra.location || "N/A",
            date: ra.created_at,
            assessorName: ra.username,
            assessor: `User #${ra.created_by}`,
          },
          taskDetails: {
            description: ra.task_description,
          },
          risks: resData.activities.flatMap((activity) =>
            activity.hazard
              ? [
                  {
                    name: activity.hazard.name,
                    severity: activity.hazard.severity,
                    likelihood: activity.hazard.likelihood,
                  },
                ]
              : []
          ),
          controlMeasures: resData.activities
            .map((activity) => (activity.hazard ? activity.hazard.control_measures : ""))
            .filter(Boolean)
            .join("; "),
          ppe: ra.ppe_selected ? JSON.parse(ra.ppe_selected) : [],
          emergency: {
            firstAid: "140",
            fireBrigade: "125",
          },
          activities: resData.activities,
          generalPlan: ra.general_plan_attachment || null,
        };

        const hazardMap = {};
        resData.activities.forEach((activity) => {
          if (activity.hazard) {
            hazardMap[activity.hazard.id] = false;
          }
        });

        setAcknowledgedHazards(hazardMap);
        setData(transformed);
      })
      .catch((err) => {
        console.error("Error fetching risk assessment details:", err);
      });
  }, [id]);

  const handleCheckbox = (field) => {
    setAcknowledgment((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const handleHazardCheck = (hazardId) => {
    setAcknowledgedHazards((prev) => ({ ...prev, [hazardId]: !prev[hazardId] }));
  };

  const handleHazardCommentChange = (hazardId, value) => {
    setHazardComments((prev) => ({ ...prev, [hazardId]: value }));
  };

  const handlePpeCheckbox = (item) => {
    setPpeAcknowledgments((prev) => ({ ...prev, [item]: !prev[item] }));
  };

  const handlePpeCommentChange = (item, value) => {
    setPpeComments((prev) => ({ ...prev, [item]: value }));
  };

  const allHazardsValid = Object.entries(acknowledgedHazards).every(
    ([hazardId, isChecked]) =>
      isChecked || (hazardComments[hazardId] && hazardComments[hazardId].trim() !== "")
  );

  const allPPEValid = Object.entries(ppeAcknowledgments).every(
    ([ppeItem, isChecked]) =>
      isChecked || (ppeComments[ppeItem] && ppeComments[ppeItem].trim() !== "")
  );

  const generalPlanValid = data?.generalPlan 
    ? acknowledgment.generalPlan || (generalPlanComment && generalPlanComment.trim() !== "")
    : true;

  const formValid = allHazardsValid && allPPEValid && generalPlanValid;

  const handleSubmitAcknowledgment = () => {
    if (!userId) {
      toast.error("User ID missing");
      return;
    }

    if (!id || isNaN(parseInt(id))) {
      toast.error("Invalid Risk Assessment ID");
      return;
    }

    setSubmitting(true);

    const structuredPPE = Object.fromEntries(
      ppeOptions.map((item) => {
        const acknowledged = ppeAcknowledgments[item] || false;
        return [
          item,
          {
            acknowledged,
            comment: !acknowledged ? (ppeComments[item] || "") : undefined,
          },
        ];
      })
    );

    const structuredHazards = Object.fromEntries(
      Object.entries(acknowledgedHazards).map(([hazardId, acknowledged]) => [
        hazardId,
        {
          acknowledged,
          comment: !acknowledged ? (hazardComments[hazardId] || "") : undefined,
        },
      ])
    );

    const payload = {
      risk_assessment_id: Number(id),
      user_id: Number(userId),
      acknowledgment_data: {
        acknowledgment,
        ppeAcknowledgments: structuredPPE,
        hazardAcknowledgments: structuredHazards,
        generalPlanAcknowledgment: {
          acknowledged: acknowledgment.generalPlan,
          comment: !acknowledgment.generalPlan ? generalPlanComment : undefined,
        },
      },
    };

    fetch(`${BASE_URL}/submit_risk_assessment_report.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast.success("Acknowledgment submitted!");
          navigate("/safety");
        } else {
          toast.error("Submission failed: " + (data.message || "Unknown error"));
        }
      })
      .catch(() => {
        toast.error("Failed to submit.");
      })
      .finally(() => setSubmitting(false));
  };

  if (!data) return <div className="p-4">Loading report...</div>;

return (
  <>
    <style>{`
      @media print {
        .no-print {
          display: none !important;
        }
      }
    `}</style>

    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center mb-4">
        <button
          onClick={() => navigate(-1)}
          className="px-4 py-2 bg-zinc-500 text-white hover:bg-gray-300 hover:text-black rounded-lg no-print"
        >
          {t("risk_back")}
        </button>

        <button
          onClick={handlePrint}
          className="p-3 bg-gray-500 text-white hover:bg-gray-400 rounded-lg no-print flex items-center justify-center"
          aria-label={t("risk_print_report")}
          title={t("risk_print_report")}
        >
          <Printer className="w-5 h-5" />
        </button>
      </div>

      <h2 className="text-3xl font-semibold">{t("risk_assessment_report")}</h2>

      {/* General Info */}
      <Section
        title={t("risk_general_info")}
        content={
          <div>
            <p>
              <strong>{t("risk_location")}:</strong> {data.generalInfo?.location || "N/A"}
            </p>
            <p>
              <strong>{t("risk_date")}:</strong> {data.generalInfo?.date}
            </p>
            <p>
              <strong>{t("risk_assessed_by")}:</strong> {data.generalInfo?.assessorName || data.generalInfo?.assessor}
            </p>
          </div>
        }
        checked={acknowledgment.generalInfo}
        onCheck={() => handleCheckbox("generalInfo")}
      />

      {/* General Plan Attachment */}
      {data.generalPlan && (
        <Section
          title={t("general_plan_title") || "General Plan"}
          content={
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
                <FileText className="w-5 h-5 text-indigo-600 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-indigo-900">General Plan</p>
                  <a
                    href={`${BASE_URL}/${data.generalPlan}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 hover:text-indigo-700 hover:underline truncate block text-sm"
                  >
                    {data.generalPlan}
                  </a>
                </div>
                <a
                  href={`${BASE_URL}/${data.generalPlan}`}
                  download
                  className="flex items-center gap-1 px-3 py-2 bg-indigo-600 text-white rounded hover:bg-indigo-700 transition text-sm flex-shrink-0 no-print"
                >
                  <Download className="w-4 h-4" />
                  Download
                </a>
              </div>

              {!acknowledgment.generalPlan && (
                <textarea
                  className="w-full border border-gray-300 rounded-md p-2 text-sm"
                  rows={3}
                  placeholder={t("general_plan_explain_placeholder") || "Please explain why you cannot acknowledge the general plan"}
                  value={generalPlanComment}
                  onChange={(e) => setGeneralPlanComment(e.target.value)}
                />
              )}

              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={acknowledgment.generalPlan}
                  onChange={() => handleCheckbox("generalPlan")}
                  className="w-4 h-4"
                />
                {t("general_plan_acknowledge") || "I acknowledge and understand the general plan"}
              </label>
            </div>
          }
        />
      )}

      {/* Activities & Hazards */}
      <Card className="shadow">
        <CardContent className="p-4 space-y-6">
          <h3 className="text-xl font-medium">{t("activities_hazards_title")}</h3>
          {data.activities?.map((activity) => (
            <div key={activity.activity_id} className="border p-4 rounded-md shadow bg-white">
              <h3 className="text-lg font-semibold text-gray-800 mb-3">
               {t("activities_hazards_activity")}: {i18n.language === "ar" ? activity.activity_name_ar : activity.activity_name}
              </h3>

{activity.hazard ? (
  <div key={activity.hazard.id} className="border border-gray-300 rounded-md p-3 bg-gray-50">
    <div className="flex flex-col gap-2 mb-2">
      <div className="flex justify-between items-center">
        <h4 className="text-md font-semibold text-red-700">
           ⚠️ {t("activities_hazards_hazard")}: {i18n.language === "ar" ? activity.hazard.name_ar : activity.hazard.name}
        </h4>
        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={acknowledgedHazards[activity.hazard.id] || false}
            onChange={() => handleHazardCheck(activity.hazard.id)}
            className="w-4 h-4"
          />
          {t("activities_hazards_acknowledge")}
        </label>
      </div>

      {!acknowledgedHazards[activity.hazard.id] && (
        <textarea
          className="w-full border border-gray-300 rounded-md p-2 text-sm"
          rows={2}
          placeholder={t("activities_hazards_explain_hazard_placeholder")}
          value={hazardComments[activity.hazard.id] || ""}
          onChange={(e) =>
            handleHazardCommentChange(activity.hazard.id, e.target.value)
          }
        />
      )}
    </div>

    <p className="text-sm text-gray-700">
      <strong>{t("activities_hazards_severity")}:</strong> {activity.hazard.severity} <br />
      <strong>{t("activities_hazards_likelihood")}:</strong> {activity.hazard.likelihood} <br />
      <strong>{t("activities_hazards_risk_level")}:</strong> {activity.hazard.risk_level}
    </p>

    <p className="mt-2 text-sm text-gray-800 whitespace-pre-line">
      <strong>{t("activities_hazards_control_measures")}:</strong>
      <br />
      {i18n.language === "ar" ? activity.hazard.control_measures_ar : activity.hazard.control_measures}
    </p>

    <div className="mt-2 text-sm text-gray-700">
      <strong>{t("activities_hazards_additional_control_measures")}:</strong>
      <ul className="list-disc ml-5 mt-1">
        {(i18n.language === "ar" 
            ? activity.hazard.additional_control_measures_ar 
            : activity.hazard.additional_control_measures
          )
          ?.split("\n")
          .map((line, idx) => <li key={idx}>{line.replace(/^- /, "")}</li>)}
      </ul>
    </div>
  </div>
) : (
  <p>{t("activities_hazards_no_hazard_assigned")}</p>
)}

            </div>
          ))}
        </CardContent>
      </Card>

      {/* PPE Required */}
<Section
  title={t("ppe_required_title")}
  content={
    <ul className="list-disc ml-5 space-y-4">
      {(Array.isArray(data.ppe) ? data.ppe : []).map((item, i) => {
        // Map the stored label to the translation key
        const ppeLabelToKey = {
          "Helmet with Chin Strap": "helmet_with_chin_strap",
          "Safety Shoes": "safety_shoes",
          "Gloves": "gloves",
          "Harness": "harness",
          "Eye Protection": "eye_protection",
          "Insulated Gloves": "insulated_gloves",
          "Face Shield": "face_shield",
          "Arc-Rated Gloves": "arc_rated_gloves",
          "Fire-Resistant Gloves": "fire_resistant_gloves",
          "Hi-Visibility Vest": "hi_visibility_vest",
          "Respirator": "respirator",
          "Cut-Resistant Gloves": "cut_resistant_gloves"
        };

        const translationKey = ppeLabelToKey[item] || item;

        return (
          <li key={i} className="flex flex-col gap-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={ppeAcknowledgments[item] || false}
                onChange={() => handlePpeCheckbox(item)}
              />
              <span>{t(translationKey)}</span>
            </label>

            {!ppeAcknowledgments[item] && (
              <textarea
                className="border border-gray-300 rounded-md p-2 text-sm w-full"
                placeholder={t("ppe_required_explain_placeholder")}
                value={ppeComments[item] || ""}
                onChange={(e) =>
                  handlePpeCommentChange(item, e.target.value)
                }
                rows={2}
              />
            )}
          </li>
        );
      })}
    </ul>
  }
/>


      {/* Emergency Preparedness */}
      <Section
        title={t("emergency_preparedness_title")}
        content={
          <ul className="list-disc ml-5">
            <li>
              <strong>{t("emergency_preparedness_first_aid")}:</strong> 140
            </li>
            <li>
              <strong>{t("emergency_preparedness_fire_brigade")}:</strong> 125
            </li>
          </ul>
        }
        checked={acknowledgment.emergencyPreparedness}
        onCheck={() => handleCheckbox("emergencyPreparedness")}
      />

      <div className="bg-yellow-50 p-4 rounded-md mb-4 border border-yellow-300">
        <p className="text-sm text-yellow-800 font-medium">
          {t("golden_rules_notice")}
        </p>
      </div>

      <div className="mt-4 flex justify-center">
        <img
  src={`${import.meta.env.BASE_URL}images/Total.jpg`}
  alt={t("visual_alt")}
  className="w-full h-auto rounded-lg shadow-md object-cover"
  onError={(e) => {
    e.target.onerror = null;
    e.target.src =
      "https://placehold.co/400x250/E0E0E0/616161?text=" + t("visual_image_load_error");
  }}
/>

      </div>

      <Separator />

      {/* Submit Acknowledgment */}
      <div className="text-center pt-6">
        <Button disabled={!formValid || submitting} onClick={handleSubmitAcknowledgment}>
          {submitting ? t("submit_acknowledgment_submitting") : t("submit_acknowledgment_button")}
        </Button>
      </div>
    </div>
  </>
);
};
export default RiskAssessmentReport;