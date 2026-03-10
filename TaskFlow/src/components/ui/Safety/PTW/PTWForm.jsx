import React, { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import { MapPin, CalendarClock, AlertCircle, CheckCircle } from "lucide-react";
import { Input } from "../../shadcn_components/input";
import { Button } from "../../shadcn_components/button";
import { Textarea } from "../../shadcn_components/textarea";
import { Checkbox } from "../../shadcn_components/checkbox";
import { Label } from "../../shadcn_components/label";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function PTWAdminFill() {
  const { t } = useTranslation();
  const { userId, authHeaders } = useAuth();

  const signaturePad = useRef(null);

  // Fix cursor misalignment on high-DPI screens and responsive layouts
  useEffect(() => {
    const canvas = signaturePad.current?.getCanvas?.();
    if (!canvas) return;

    const ratio = window.devicePixelRatio || 1;
    const displayWidth = canvas.offsetWidth;
    const displayHeight = canvas.offsetHeight;

    canvas.width = displayWidth * ratio;
    canvas.height = displayHeight * ratio;
    canvas.getContext("2d").scale(ratio, ratio);
  }, []);

  const [, setSignatureData] = useState(null);
  const { risk_assessment_id } = useParams();
  const riskAssessmentId = Number(risk_assessment_id);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [, setRiskAssessment] = useState(null);
  const [activities, setActivities] = useState([]);
  const [ptwData, setPtwData] = useState({
    location: "",
    typeOfWork: "",
    startDatetime: "",
    endDatetime: "",
    preliminarySiteVisit: false,
    coActivityRisksAddressed: false,
    emergencyMeasuresDefined: false,
    notes: "",
    hazardsApproved: {},
  });

  useEffect(() => {
    if (!riskAssessmentId) {
      setError("Missing riskAssessmentId");
      setLoading(false);
      return;
    }

    fetch(`${BASE_URL}/get_risk_assessment_details.php?id=${riskAssessmentId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.riskAssessment) {
          setError("Risk assessment not found");
          setLoading(false);
          return;
        }

        setRiskAssessment(data.riskAssessment);
        setActivities(data.activities);

        setPtwData((prev) => ({
          ...prev,
          location: data.riskAssessment.location || "",
           typeOfWork: data.riskAssessment.type_of_work_name || "",
        }));

        setLoading(false);
      })
      .catch(() => {
        setError("Failed to load risk assessment details");
        setLoading(false);
      });
  }, [riskAssessmentId]);

  function handleInputChange(e) {
    const { name, type, checked, value } = e.target;
    setPtwData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function toggleHazardApproval(hazardId) {
    setPtwData((prev) => ({
      ...prev,
      hazardsApproved: {
        ...prev.hazardsApproved,
        [hazardId]: !prev.hazardsApproved[hazardId],
      },
    }));
  }

  if (loading)
    return (
      <div className="flex justify-center items-center h-48 text-gray-500 select-none">
        Loading risk assessment details...
      </div>
    );

  if (error)
    return (
      <div className="text-red-700 max-w-3xl mx-auto p-6 border border-red-300 rounded-md mt-6 bg-red-50 select-none">
        {error}
      </div>
    );

  async function handleSubmit(e) {
    e.preventDefault();

    const hazardArray = Object.entries(ptwData.hazardsApproved).map(([hazard_id, approved]) => ({
      hazard_id: Number(hazard_id),
      approved: !!approved,
    }));

    const payload = {
      risk_assessment_id: riskAssessmentId,
      
      location: ptwData.location,
      start_datetime: ptwData.startDatetime,
      end_datetime: ptwData.endDatetime,
      status: "Approved",
      preliminary_site_visit: ptwData.preliminarySiteVisit,
      co_activity_risks_addressed: ptwData.coActivityRisksAddressed,
      emergency_measures_defined: ptwData.emergencyMeasuresDefined,
      notes: ptwData.notes,
      hazards: hazardArray,
    };

    try {
      const response = await fetch(`${BASE_URL}/create_ptw.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders, // spread authHeaders from context (includes X-User-Id and role)
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`PTW successfully created! ID: ${result.ptw_id}`);
        // Optional: redirect or reset form
      } else {
        toast.error("Failed to create PTW: " + (result.error || "Unknown error"));
      }
    } catch (err) {
      toast.error("Server error. Please try again.");
      console.error(err);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto p-10 bg-white border border-gray-200 rounded-lg shadow-lg space-y-10">
      <h2 className="text-3xl font-extrabold text-slate-900 mb-8 tracking-tight">
        {t("create_ptw")}
      </h2>

      {/* Location */}
      <div className="space-y-1">
        <Label htmlFor="location" className="text-lg font-semibold flex items-center gap-2 text-slate-800">
          <MapPin className="w-5 h-5 text-slate-500" /> {t("location")}
        </Label>
        <Input
          id="location"
          name="location"
          value={ptwData.location}
          onChange={handleInputChange}
          required
          placeholder="Enter work location"
          className="w-full rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500"
        />
      </div>

      {/* Type of Work */}

<div className="space-y-1">
  <Label className="text-lg font-semibold flex items-center gap-2 text-slate-800">
    <AlertCircle className="w-5 h-5 text-slate-500" /> {t("type_of_work")}
  </Label>
  <div className="text-slate-700 px-4 py-2 bg-slate-100 rounded-md border border-gray-200">
    {ptwData.typeOfWork || "N/A"}
  </div>
</div>



      {/* Start and End DateTime */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
        <div className="space-y-1">
          <Label htmlFor="startDatetime" className="text-lg font-semibold flex items-center gap-2 text-slate-800">
            <CalendarClock className="w-5 h-5 text-slate-500" /> {t("start_datetime")}
          </Label>
          <Input
            id="startDatetime"
            type="datetime-local"
            name="startDatetime"
            value={ptwData.startDatetime}
            onChange={handleInputChange}
            required
            className="w-full rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="endDatetime" className="text-lg font-semibold flex items-center gap-2 text-slate-800">
            <CalendarClock className="w-5 h-5 text-slate-500" /> {t("end_datetime")}
          </Label>
          <Input
            id="endDatetime"
            type="datetime-local"
            name="endDatetime"
            value={ptwData.endDatetime}
            onChange={handleInputChange}
            required
            className="w-full rounded-md border-gray-300 focus:border-blue-500 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Additional Safety Checks */}
      <fieldset className="space-y-5 border border-gray-200 rounded-md p-6 bg-slate-50">
        <legend className="font-semibold text-lg text-slate-800 mb-4">
          {t("additional_safety_checks")}
        </legend>

        {[
          { id: "preliminarySiteVisit", label: t("preliminary_visit") },
          { id: "coActivityRisksAddressed", label: t("coactivity_risks") },
          { id: "emergencyMeasuresDefined", label: t("emergency_measures") },
        ].map(({ id, label }) => (
          <div key={id} className="flex items-center space-x-3">
            <Checkbox
              id={id}
              checked={ptwData[id]}
              onCheckedChange={(checked) =>
                setPtwData((prev) => ({
                  ...prev,
                  [id]: checked ?? false,
                }))
              }
              className="h-5 w-5 border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
            />
            <Label htmlFor={id} className="cursor-pointer select-none text-slate-700 text-base">
              {label}
            </Label>
          </div>
        ))}
      </fieldset>

      {/* Hazard Approvals */}
      <section>
        <h3 className="text-xl font-semibold mb-6 flex items-center gap-3 text-slate-900">
          <CheckCircle className="w-6 h-6 text-green-600" />
          {t("approve_hazards")}
        </h3>

        {activities.length === 0 && (
          <p className="text-slate-600 italic mb-6">{t("no_hazards_found")}</p>
        )}

        {activities.length > 0 && (
<div className="space-y-5">
  {activities.map(({ hazard }) =>
    hazard ? (
      <div
        key={hazard.id}
        className="border border-gray-200 rounded-md p-5 hover:shadow-lg transition-shadow cursor-default focus:outline-none focus:ring-2 focus:ring-blue-400"
      >
        <label className="inline-flex items-start gap-5 cursor-pointer select-none">
          <Checkbox
            checked={!!ptwData.hazardsApproved[hazard.id]}
            onCheckedChange={() => toggleHazardApproval(hazard.id)}
            aria-label={`Approve hazard ${hazard.name}`}
            className="mt-1"
          />
          <div>
            <p className="font-semibold text-slate-900 text-lg leading-tight">{hazard.name}</p>
            <p className="text-sm text-slate-600 mt-1">
              <span>Severity: <strong>{hazard.severity}</strong></span>
              <span className="mx-3" aria-hidden="true">|</span>
              <span>Likelihood: <strong>{hazard.likelihood}</strong></span>
              <span className="mx-3" aria-hidden="true">|</span>
              <span>Risk Level: <strong>{hazard.risk_level}</strong></span>
            </p>
            <p className="mt-3 text-sm text-slate-700">
              {t("controls")} {hazard.control_measures}
            </p>
            {hazard.additional_control_measures && (
              <p className="mt-1 text-sm text-slate-700 italic">
                {t("additional")} {hazard.additional_control_measures}
              </p>
            )}
          </div>
        </label>
      </div>
    ) : null
  )}
</div>

        )}
      </section>

      {/* Notes */}
      <div className="space-y-2">
        <Label htmlFor="notes" className="text-lg font-semibold text-slate-800">
         {t("additional_notes")}
        </Label>
        <Textarea
          id="notes"
          name="notes"
          value={ptwData.notes}
          onChange={handleInputChange}
          rows={5}
          placeholder="Any additional notes or comments..."
          className="resize-y rounded-md border border-gray-300 focus:border-blue-500 focus:ring-blue-500"
        />
      </div>
      {/* Submit button */}
      <div className="pt-6">
        <Button
          type="submit"
          className="w-full bg-zinc-700 hover:bg-zinc-800 text-white font-semibold transition-colors rounded-md"
        >
          {t("submit_ptw")}
        </Button>
      </div>
    </form>
  );
}
