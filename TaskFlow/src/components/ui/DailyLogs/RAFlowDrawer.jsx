import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X, CheckCircle2, Clock, AlertTriangle, FileText, Users,
  ClipboardCheck, Shield, ArrowLeft, Loader2, Check,
  MapPin, CalendarClock, AlertCircle as AlertCircleIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";

// ─── Re-use your existing sub-form components ──────────────────────────────
import { useForm, useFieldArray, useWatch } from "react-hook-form";
import GeneralInfo from "@/components/ui/Safety/RiskAssessment/GeneralInfo";
import TaskDetails from "@/components/ui/Safety/RiskAssessment/TaskDetails";
import RiskEvaluation from "@/components/ui/Safety/RiskAssessment/RiskEvaluation";
import ControlMeasures from "@/components/ui/Safety/RiskAssessment/ControlMeasures";
import PPERequired from "@/components/ui/Safety/RiskAssessment/PpeRequired";
import EmergencyPreparedness from "@/components/ui/Safety/RiskAssessment/Emergency";
import AssignUsersToRA from "@/components/ui/Safety/RiskAssessment/AssignUsersToRA";
import { Checkbox } from "@/components/ui/shadcn_components/checkbox";
import { Label } from "@/components/ui/shadcn_components/label";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// ─── Step definitions ──────────────────────────────────────────────────────
const STEPS = {
  CREATE:      "create",
  ASSIGN:      "assign",
  ACKNOWLEDGE: "acknowledge",
  COMPLETE:    "complete",
  PTW:         "ptw",
  VIEW_PTW:    "view_ptw",    // ← terminal: read-only PTW viewer for everyone
};

// ─── Status pill shown on the TaskCard button ──────────────────────────────
export const RAStatusPill = ({ status }) => {
  const map = {
    loading:     { label: "...",               color: "bg-gray-100 text-gray-500",                          dot: "bg-gray-400" },
    none:        { label: "Start RA",          color: "bg-blue-50 text-blue-700 border border-blue-200",    dot: "bg-blue-500" },
    draft:       { label: "Draft RA",          color: "bg-amber-50 text-amber-700 border border-amber-200", dot: "bg-amber-500" },
    needs_ack:   { label: "Action needed",     color: "bg-red-50 text-red-700 border border-red-200",       dot: "bg-red-500 animate-pulse" },
    ack_pending: { label: "Awaiting others",   color: "bg-purple-50 text-purple-700 border border-purple-200", dot: "bg-purple-500" },
    complete:    { label: "RA Complete",       color: "bg-green-50 text-green-700 border border-green-200",  dot: "bg-green-500" },
    ptw_issued:  { label: "PTW Issued",        color: "bg-emerald-50 text-emerald-700 border border-emerald-300", dot: "bg-emerald-500" },
    error:       { label: "Error",             color: "bg-gray-100 text-gray-500",                           dot: "bg-gray-400" },
  };
  const cfg = map[status] ?? map.none;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${cfg.color}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};

// ─── Step Indicator ────────────────────────────────────────────────────────
const StepIndicator = ({ steps, currentIndex }) => (
  <div className="flex items-center gap-0">
    {steps.map((step, i) => {
      const done   = i < currentIndex;
      const active = i === currentIndex;
      return (
        <React.Fragment key={step.key}>
          <div className="flex flex-col items-center gap-1">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${
              done    ? "bg-zinc-900 text-white"
              : active ? "bg-zinc-900 text-white ring-4 ring-zinc-900/20"
              :          "bg-gray-100 text-gray-400"
            }`}>
              {done ? <Check className="w-4 h-4" /> : i + 1}
            </div>
            <span className={`text-[10px] font-medium whitespace-nowrap ${active ? "text-zinc-900" : "text-gray-400"}`}>
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-0.5 mx-2 mb-4 transition-all duration-500 ${done ? "bg-zinc-900" : "bg-gray-200"}`} />
          )}
        </React.Fragment>
      );
    })}
  </div>
);

// ─── Inline PTW Viewer (read-only, for everyone once PTW is issued) ──────────
function InlinePTWView({ raId, onClose }) {
  const { authHeaders } = useAuth();
  const { t } = useTranslation();
  const [ptw,      setPtw]      = useState(null);
  const [hazards,  setHazards]  = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);

  useEffect(() => {
    if (!raId) return;
    // Step 1: get the PTW id for this RA
    fetch(`${BASE_URL}/get_ptws_by_risk_assessment.php?risk_assessment_id=${raId}`, { headers: authHeaders })
      .then(r => r.json())
      .then(data => {
        if (!data.success || !data.ptws?.length) {
          setError("No PTW found for this risk assessment.");
          setLoading(false);
          return;
        }
        const latestPtw = data.ptws[0]; // most recent first
        // Step 2: get full PTW details
        return fetch(`${BASE_URL}/get_ptw_details.php?id=${latestPtw.id}`, { headers: authHeaders })
          .then(r => r.json())
          .then(detail => {
            if (detail.success) {
              setPtw(detail.ptw);
              setHazards(detail.hazards || []);
            } else {
              setError(detail.error || "Failed to load PTW details.");
            }
            setLoading(false);
          });
      })
      .catch(() => {
        setError("Network error loading PTW.");
        setLoading(false);
      });
  }, [raId, authHeaders]);

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-48 gap-3 text-gray-500">
      <Loader2 className="w-7 h-7 animate-spin" />
      <p className="text-sm">Loading permit…</p>
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
      <div className="w-14 h-14 rounded-full bg-red-50 border-4 border-red-100 flex items-center justify-center">
        <AlertTriangle className="w-7 h-7 text-red-400" />
      </div>
      <p className="text-sm text-red-600 max-w-xs">{error}</p>
      <button onClick={onClose} className="text-sm text-gray-400 hover:text-gray-600">Close</button>
    </div>
  );

  const statusColors = {
    approved: "bg-emerald-100 text-emerald-800 border border-emerald-200",
    pending:  "bg-amber-100 text-amber-800 border border-amber-200",
    closed:   "bg-red-100 text-red-800 border border-red-200",
  };
  const statusClass = statusColors[ptw?.status?.toLowerCase()] || "bg-gray-100 text-gray-700";
  const fmt = (d) => d ? new Date(d).toLocaleString() : "—";

  return (
    <div className="space-y-5 pb-8">
      {/* PTW header badge */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
            <Shield className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Permit to Work</p>
            <p className="text-lg font-bold text-gray-900">PTW #{ptw?.id}</p>
          </div>
        </div>
        <span className={`text-xs font-semibold px-3 py-1 rounded-full ${statusClass}`}>
          {ptw?.status}
        </span>
      </div>

      {/* Info grid */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Location",     value: ptw?.location },
          { label: "Type of Work", value: ptw?.type_of_work_name },
          { label: "Issued by",    value: ptw?.issued_by_username || ptw?.issued_by_name },
          { label: "RA Reference", value: `RA #${ptw?.risk_assessment_id}` },
        ].map(({ label, value }) => (
          <div key={label} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
            <p className="text-sm font-medium text-gray-800 mt-0.5 truncate">{value || "—"}</p>
          </div>
        ))}
      </div>

      {/* Date range */}
      <div className="border border-gray-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-2 divide-x divide-gray-200">
          {[
            { label: "Start",  value: fmt(ptw?.start_datetime) },
            { label: "End",    value: fmt(ptw?.end_datetime) },
          ].map(({ label, value }) => (
            <div key={label} className="p-3">
              <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide flex items-center gap-1">
                <CalendarClock className="w-3 h-3" /> {label}
              </p>
              <p className="text-sm font-medium text-gray-800 mt-0.5">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Safety checks */}
      <div className="border border-gray-200 rounded-xl p-4 space-y-2">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Safety Checks</p>
        {[
          { label: t("preliminary_visit"),  value: ptw?.preliminary_site_visit },
          { label: t("coactivity_risks"),   value: ptw?.co_activity_risks_addressed },
          { label: t("emergency_measures"), value: ptw?.emergency_measures_defined },
        ].map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between text-sm">
            <span className="text-gray-600">{label}</span>
            <span className={`font-semibold ${value ? "text-green-600" : "text-red-500"}`}>
              {value ? "✓ Yes" : "✗ No"}
            </span>
          </div>
        ))}
      </div>

      {/* Hazard approvals */}
      {hazards.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Hazard Approvals</p>
          {hazards.map(({ id, hazard_name, approved }) => (
            <div key={id} className="flex items-center justify-between border border-gray-200 rounded-xl px-4 py-3">
              <span className="text-sm text-gray-700 truncate">{hazard_name || `Hazard #${id}`}</span>
              <span className={`flex items-center gap-1.5 text-xs font-semibold shrink-0 ml-3 ${approved ? "text-green-600" : "text-red-500"}`}>
                {approved
                  ? <><CheckCircle2 className="w-4 h-4" /> Approved</>
                  : <><AlertTriangle className="w-4 h-4" /> Not approved</>
                }
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Notes */}
      {ptw?.notes && (
        <div className="bg-gray-50 border border-gray-100 rounded-xl p-4">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1.5">Notes</p>
          <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed">{ptw.notes}</p>
        </div>
      )}

      <button
        onClick={onClose}
        className="w-full py-3 rounded-xl font-semibold text-sm border-2 border-gray-200 text-gray-700 hover:bg-gray-50 transition-all"
      >
        Close
      </button>
    </div>
  );
}

// ─── Inline PTW Form ────────────────────────────────────────────────────────
/**
 * Extracted from PTWAdminFill but accepts raId as a prop instead of useParams.
 * Only rendered for users with can_issue_ptw === true.
 */
function InlinePTWForm({ raId, onComplete }) {
  const { authHeaders } = useAuth();
  const { t } = useTranslation();
  const [loading, setLoading]     = useState(true);
  const [activities, setActivities] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [ptwData, setPtwData] = useState({
    location:                    "",
    typeOfWork:                  "",
    startDatetime:               "",
    endDatetime:                 "",
    preliminarySiteVisit:        false,
    coActivityRisksAddressed:    false,
    emergencyMeasuresDefined:    false,
    notes:                       "",
    hazardsApproved:             {},
  });

  useEffect(() => {
    if (!raId) return;
    fetch(`${BASE_URL}/get_risk_assessment_details.php?id=${raId}`)
      .then(r => r.json())
      .then(data => {
        if (!data.riskAssessment) return;
        setActivities(data.activities || []);
        setPtwData(prev => ({
          ...prev,
          location:    data.riskAssessment.location || "",
          typeOfWork:  data.riskAssessment.type_of_work_name || "",
        }));
      })
      .catch(() => toast.error("Failed to load RA details for PTW"))
      .finally(() => setLoading(false));
  }, [raId]);

  function handleInputChange(e) {
    const { name, type, checked, value } = e.target;
    setPtwData(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  }

  function toggleHazard(hazardId) {
    setPtwData(prev => ({
      ...prev,
      hazardsApproved: { ...prev.hazardsApproved, [hazardId]: !prev.hazardsApproved[hazardId] },
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!ptwData.startDatetime || !ptwData.endDatetime) {
      toast.error("Please set start and end date/time");
      return;
    }
    setSubmitting(true);
    try {
      const hazardArray = Object.entries(ptwData.hazardsApproved).map(([hazard_id, approved]) => ({
        hazard_id: Number(hazard_id),
        approved:  !!approved,
      }));
      const res = await fetch(`${BASE_URL}/create_ptw.php`, {
        method:  "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          risk_assessment_id:          raId,
          location:                    ptwData.location,
          start_datetime:              ptwData.startDatetime,
          end_datetime:                ptwData.endDatetime,
          status:                      "Approved",
          preliminary_site_visit:      ptwData.preliminarySiteVisit,
          co_activity_risks_addressed: ptwData.coActivityRisksAddressed,
          emergency_measures_defined:  ptwData.emergencyMeasuresDefined,
          notes:                       ptwData.notes,
          hazards:                     hazardArray,
        }),
      });
      const result = await res.json();
      if (result.success) {
        toast.success(`PTW #${result.ptw_id} issued successfully!`);
        onComplete(result.ptw_id);
      } else {
        toast.error("Failed to create PTW: " + (result.error || "Unknown error"));
      }
    } catch {
      toast.error("Server error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-48 gap-3 text-gray-500">
      <Loader2 className="w-7 h-7 animate-spin" />
      <p className="text-sm">Loading RA details…</p>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-8">

      {/* Location */}
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-gray-400" /> {t("location")}
        </label>
        <input
          name="location"
          value={ptwData.location}
          onChange={handleInputChange}
          required
          placeholder="Work location"
          className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-zinc-900"
        />
      </div>

      {/* Type of Work — read-only */}
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
          <AlertCircleIcon className="w-4 h-4 text-gray-400" /> {t("type_of_work")}
        </label>
        <div className="text-sm text-gray-700 px-3 py-2.5 bg-gray-50 rounded-xl border border-gray-100">
          {ptwData.typeOfWork || "N/A"}
        </div>
      </div>

      {/* Start / End datetime */}
      <div className="grid grid-cols-2 gap-4">
        {[
          { name: "startDatetime", label: t("start_datetime") },
          { name: "endDatetime",   label: t("end_datetime") },
        ].map(({ name, label }) => (
          <div key={name} className="space-y-1.5">
            <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-gray-400" /> {label}
            </label>
            <input
              type="datetime-local"
              name={name}
              value={ptwData[name]}
              onChange={handleInputChange}
              required
              className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </div>
        ))}
      </div>

      {/* Safety checks */}
      <div className="border border-gray-100 rounded-xl p-4 bg-gray-50 space-y-3">
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{t("additional_safety_checks")}</p>
        {[
          { id: "preliminarySiteVisit",     label: t("preliminary_visit") },
          { id: "coActivityRisksAddressed", label: t("coactivity_risks") },
          { id: "emergencyMeasuresDefined", label: t("emergency_measures") },
        ].map(({ id, label }) => (
          <label key={id} className="flex items-center gap-3 cursor-pointer">
            <Checkbox
              checked={ptwData[id]}
              onCheckedChange={checked => setPtwData(prev => ({ ...prev, [id]: !!checked }))}
              className="h-4 w-4"
            />
            <span className="text-sm text-gray-700">{label}</span>
          </label>
        ))}
      </div>

      {/* Hazard approvals */}
      {activities.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-500" /> {t("approve_hazards")}
          </p>
          {activities.map(({ hazard }) =>
            hazard ? (
              <label
                key={hazard.id}
                className="flex items-start gap-3 border border-gray-200 rounded-xl p-3 cursor-pointer hover:bg-gray-50 transition-colors"
              >
                <Checkbox
                  checked={!!ptwData.hazardsApproved[hazard.id]}
                  onCheckedChange={() => toggleHazard(hazard.id)}
                  className="mt-0.5 h-4 w-4 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900">{hazard.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Severity: <strong>{hazard.severity}</strong> · Likelihood: <strong>{hazard.likelihood}</strong> · Risk: <strong>{hazard.risk_level}</strong>
                  </p>
                  <p className="text-xs text-gray-600 mt-1 leading-relaxed">{hazard.control_measures}</p>
                </div>
              </label>
            ) : null
          )}
        </div>
      )}

      {/* Notes */}
      <div className="space-y-1.5">
        <label className="text-sm font-semibold text-gray-700">{t("additional_notes")}</label>
        <textarea
          name="notes"
          value={ptwData.notes}
          onChange={handleInputChange}
          rows={3}
          placeholder="Any additional notes…"
          className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-zinc-900"
        />
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={submitting}
        className="w-full py-3 rounded-xl font-semibold text-sm bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
      >
        {submitting
          ? <><Loader2 className="w-4 h-4 animate-spin" /> Issuing PTW…</>
          : <><Shield className="w-4 h-4" /> {t("submit_ptw")}</>
        }
      </button>
    </form>
  );
}

// ─── PTW Issued success panel ───────────────────────────────────────────────
function PTWIssuedPanel({ ptwId, onClose }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 py-16">
      <div className="w-20 h-20 rounded-full bg-green-50 border-4 border-green-200 flex items-center justify-center">
        <Shield className="w-10 h-10 text-green-500" />
      </div>
      <div className="text-center space-y-2">
        <h3 className="text-xl font-bold text-gray-900">Permit to Work Issued!</h3>
        <p className="text-sm text-gray-500 max-w-xs">
          PTW <span className="font-semibold text-gray-700">#{ptwId}</span> has been successfully issued. The team can now begin work.
        </p>
      </div>
      <button
        onClick={onClose}
        className="px-6 py-3 bg-zinc-900 text-white rounded-xl font-semibold text-sm hover:bg-zinc-800 transition-all"
      >
        Done
      </button>
    </div>
  );
}

// ─── Complete State panel ───────────────────────────────────────────────────
function CompletePanel({ ra, canIssuePtw, onIssuePtw, onClose }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 py-16">
      <div className="w-20 h-20 rounded-full bg-green-50 border-4 border-green-200 flex items-center justify-center">
        <CheckCircle2 className="w-10 h-10 text-green-500" />
      </div>
      <div className="text-center space-y-2">
        <h3 className="text-xl font-bold text-gray-900">Risk Assessment Complete</h3>
        <p className="text-sm text-gray-500 max-w-xs">
          {canIssuePtw
            ? "All team members have acknowledged. You can now issue a Permit to Work."
            : "All team members have acknowledged the risk assessment."}
        </p>
      </div>

      {canIssuePtw ? (
        <button
          onClick={onIssuePtw}
          className="flex items-center gap-2 px-6 py-3 bg-zinc-900 text-white rounded-xl font-semibold text-sm hover:bg-zinc-800 transition-all"
        >
          <Shield className="w-4 h-4" />
          Issue Permit to Work
        </button>
      ) : (
        <div className="flex items-center gap-2 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700 max-w-xs text-center">
          <Shield className="w-4 h-4 shrink-0" />
          Waiting for an authorised person to issue the PTW.
        </div>
      )}

      <button onClick={onClose} className="text-sm text-gray-400 hover:text-gray-600 transition-colors">
        Close
      </button>
    </div>
  );
}

// ─── Acknowledgment Form (inline) ───────────────────────────────────────────
function AcknowledgeForm({ raId, onComplete, onClose }) {
  const { userId } = useAuth();
  const { t, i18n } = useTranslation();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [acknowledgedHazards, setAcknowledgedHazards] = useState({});
  const [hazardComments,      setHazardComments]       = useState({});
  const [ppeAcknowledgments,  setPpeAcknowledgments]   = useState({});
  const [ppeComments,         setPpeComments]           = useState({});

  useEffect(() => {
    if (!raId) return;
    fetch(`${BASE_URL}/get_risk_assessment_details.php?id=${raId}`)
      .then(r => r.json())
      .then(res => {
        if (!res.riskAssessment) return;
        const ra = res.riskAssessment;
        const hazardMap = {};
        res.activities.forEach(act => { if (act.hazard) hazardMap[act.hazard.id] = false; });
        setAcknowledgedHazards(hazardMap);
        setData({
          generalInfo: { location: ra.location || "N/A", date: ra.created_at, assessorName: ra.username },
          activities:  res.activities,
          ppe:         ra.ppe_selected ? JSON.parse(ra.ppe_selected) : [],
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [raId]);

  const allHazardsValid = Object.entries(acknowledgedHazards).every(
    ([hId, checked]) => checked || hazardComments[hId]?.trim()
  );
  const allPPEValid = (data?.ppe || []).every(
    item => ppeAcknowledgments[item] || ppeComments[item]?.trim()
  );
  const formValid = allHazardsValid && allPPEValid;

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/submit_risk_assessment_report.php`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          risk_assessment_id: Number(raId),
          user_id:            Number(userId),
          acknowledgment_data: {
            hazardAcknowledgments: Object.fromEntries(
              Object.entries(acknowledgedHazards).map(([id, ack]) => [
                id, { acknowledged: ack, comment: !ack ? hazardComments[id] : undefined },
              ])
            ),
            ppeAcknowledgments: Object.fromEntries(
              (data?.ppe || []).map(item => [
                item, { acknowledged: !!ppeAcknowledgments[item], comment: !ppeAcknowledgments[item] ? ppeComments[item] : undefined },
              ])
            ),
          },
        }),
      });
      const result = await res.json();
      if (result.success) {
        toast.success("Acknowledgment submitted!");
        onComplete();
      } else {
        toast.error("Submission failed: " + (result.message || "Unknown error"));
      }
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-64 gap-3 text-gray-500">
      <Loader2 className="w-8 h-8 animate-spin" />
      <p className="text-sm">Loading risk assessment…</p>
    </div>
  );

  if (!data) return <div className="p-6 text-center text-red-600">Failed to load RA details.</div>;

  return (
    <div className="space-y-6 pb-8">
      {/* Info strip */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Location", value: data.generalInfo.location },
          { label: "Date",     value: new Date(data.generalInfo.date).toLocaleDateString() },
          { label: "Assessor", value: data.generalInfo.assessorName },
        ].map(({ label, value }) => (
          <div key={label} className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">{label}</p>
            <p className="text-sm font-medium text-gray-800 mt-0.5 truncate">{value}</p>
          </div>
        ))}
      </div>

      {/* Hazards */}
      <div>
        <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500" /> Hazards to Acknowledge
        </h3>
        <div className="space-y-3">
          {data.activities?.map(activity => (
            <div key={activity.activity_id} className="border border-gray-200 rounded-xl overflow-hidden">
              <div className="bg-gray-50 px-4 py-2.5 border-b border-gray-200">
                <p className="text-xs font-semibold text-gray-600">
                  {i18n.language === "ar" ? activity.activity_name_ar : activity.activity_name}
                </p>
              </div>
              {activity.hazard ? (
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <p className="text-sm font-semibold text-red-700">
                        ⚠️ {i18n.language === "ar" ? activity.hazard.name_ar : activity.hazard.name}
                      </p>
                      <div className="flex gap-3 mt-1.5">
                        {[["Severity", activity.hazard.severity], ["Likelihood", activity.hazard.likelihood], ["Risk", activity.hazard.risk_level]].map(([k, v]) => (
                          <span key={k} className="text-[10px] text-gray-500">
                            <span className="font-semibold text-gray-600">{k}:</span> {v}
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                        <span className="font-semibold">Controls:</span>{" "}
                        {i18n.language === "ar" ? activity.hazard.control_measures_ar : activity.hazard.control_measures}
                      </p>
                    </div>
                    <div
                      onClick={() => setAcknowledgedHazards(p => ({ ...p, [activity.hazard.id]: !p[activity.hazard.id] }))}
                      className={`w-5 h-5 rounded border-2 flex items-center justify-center cursor-pointer transition-all shrink-0 mt-1 ${
                        acknowledgedHazards[activity.hazard.id] ? "bg-green-500 border-green-500" : "border-gray-300"
                      }`}
                    >
                      {acknowledgedHazards[activity.hazard.id] && <Check className="w-3 h-3 text-white" />}
                    </div>
                  </div>
                  {!acknowledgedHazards[activity.hazard.id] && (
                    <textarea
                      className="w-full text-xs border border-amber-200 bg-amber-50 rounded-lg p-2.5 resize-none focus:outline-none focus:ring-2 focus:ring-amber-300 placeholder:text-amber-400"
                      rows={2}
                      placeholder="Explain why you cannot acknowledge this hazard…"
                      value={hazardComments[activity.hazard.id] || ""}
                      onChange={e => setHazardComments(p => ({ ...p, [activity.hazard.id]: e.target.value }))}
                    />
                  )}
                </div>
              ) : (
                <p className="p-4 text-xs text-gray-400 italic">No hazard assigned</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* PPE */}
      {data.ppe?.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wide mb-3 flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-500" /> PPE Requirements
          </h3>
          <div className="grid grid-cols-1 gap-2">
            {data.ppe.map((item, i) => (
              <div key={i} className="border border-gray-200 rounded-xl p-3 space-y-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <div
                    onClick={() => setPpeAcknowledgments(p => ({ ...p, [item]: !p[item] }))}
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center cursor-pointer transition-all shrink-0 ${
                      ppeAcknowledgments[item] ? "bg-green-500 border-green-500" : "border-gray-300"
                    }`}
                  >
                    {ppeAcknowledgments[item] && <Check className="w-3 h-3 text-white" />}
                  </div>
                  <span className="text-sm font-medium text-gray-700">{item}</span>
                </label>
                {!ppeAcknowledgments[item] && (
                  <textarea
                    className="w-full text-xs border border-amber-200 bg-amber-50 rounded-lg p-2 resize-none focus:outline-none focus:ring-2 focus:ring-amber-300 placeholder:text-amber-400"
                    rows={2}
                    placeholder="Explain why you cannot comply…"
                    value={ppeComments[item] || ""}
                    onChange={e => setPpeComments(p => ({ ...p, [item]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Emergency */}
      <div className="bg-red-50 border border-red-200 rounded-xl p-4">
        <h3 className="text-xs font-bold text-red-700 uppercase tracking-wide mb-2">Emergency Contacts</h3>
        <div className="flex gap-6 text-sm">
          <span><span className="font-semibold text-gray-700">First Aid:</span> <span className="text-red-700 font-bold">140</span></span>
          <span><span className="font-semibold text-gray-700">Fire Brigade:</span> <span className="text-red-700 font-bold">125</span></span>
        </div>
      </div>

      <button
        onClick={handleSubmit}
        disabled={!formValid || submitting}
        className="w-full py-3 rounded-xl font-semibold text-sm transition-all bg-zinc-900 text-white hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
      >
        {submitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting…</> : <><ClipboardCheck className="w-4 h-4" /> Submit Acknowledgment</>}
      </button>
    </div>
  );
}

// ─── Create RA form (step 1) ───────────────────────────────────────────────
function CreateRAForm({ task, onCreated, onSavedDraft }) {
  const { userId, isAdmin, teamIds, authHeaders } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [projects,       setProjects]       = useState([]);
  const [users,          setUsers]          = useState([]);
  const [templates,      setTemplates]      = useState([]);
  const [activitiesList, setActivitiesList] = useState([]);
  const [hazardsList,    setHazardsList]    = useState([]);

  const { register, control, handleSubmit, watch, setValue } = useForm({
    defaultValues: {
      task_id:       task?.id || "",
      project_id:    task?.project_id || "",
      location:      "",
      date:          new Date().toISOString().split("T")[0],
      supervisor:    task?.assigned_to_user_id || "",
      type_of_work:  task?.template_id || "",
      taskDetails:   [{ stepNo: "Step 1", activity: "", hazards: "", existingControls: "" }],
      riskEvaluation:[{ hazard: "", severity: "", likelihood: "", riskLevel: "" }],
      controlMeasures:[{ hazard: "", additionalControls: "" }],
      ppeRequired:   [],
      ppeOther:      "",
      authorization: { preparedBy: "", preparedDate: "", approvedBy: "", approvedDate: "" },
    },
  });

  const { fields: taskFields, append, remove, replace: replaceTaskDetails } = useFieldArray({ control, name: "taskDetails" });
  const { fields: riskFields,    replace: replaceRisk }           = useFieldArray({ control, name: "riskEvaluation" });
  const { fields: controlFields, replace: replaceControlMeasures } = useFieldArray({ control, name: "controlMeasures" });

  const selectedTypeOfWork = useWatch({ control, name: "type_of_work" });
  const taskDetails        = useWatch({ control, name: "taskDetails" }) || [];
  const projectId          = watch("project_id");

  useEffect(() => {
    if (!projectId) { setValue("location", ""); return; }
    const p = projects.find(p => Number(p.id) === Number(projectId));
    if (p) setValue("location", p.location || "");
  }, [projectId, projects, setValue]);

  useEffect(() => {
    if (taskFields.length === 0) return;
    replaceTaskDetails(taskFields.map((f, i) => ({ ...f, stepNo: `Step ${i + 1}` })));
  }, [taskFields.length]);

  useEffect(() => {
    if (!isAdmin && teamIds.length === 0) return;
    Promise.all([
      fetch(`${BASE_URL}/get_projects.php`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teamIds, isAdmin }) }).then(r => r.json()),
      fetch(`${BASE_URL}/get_users.php`,          { headers: { ...authHeaders } }).then(r => r.json()),
      fetch(`${BASE_URL}/get_activity.php`,        { headers: { ...authHeaders } }).then(r => r.json()),
      fetch(`${BASE_URL}/get_task_templates.php`,  { headers: { ...authHeaders } }).then(r => r.json()),
    ]).then(([proj, usr, acts, tmpls]) => {
      setProjects(proj.projects || []);
      setUsers(usr.users || []);
      setActivitiesList(Array.isArray(acts) ? acts : []);
      setTemplates(tmpls.templates || []);
    }).catch(console.error);
  }, [teamIds, isAdmin, authHeaders]);

  const selectedActivityIds = taskDetails.map(td => td.activity).filter(Boolean).map(Number);
  useEffect(() => {
    if (!selectedActivityIds.length) { setHazardsList([]); return; }
    Promise.all(
      selectedActivityIds.map(id =>
        fetch(`${BASE_URL}/get_hazards.php?activity_id=${id}`, { headers: { ...authHeaders } })
          .then(r => r.json()).then(d => d.hazards || []).catch(() => [])
      )
    ).then(all => {
      const seen = new Set(); const merged = [];
      all.flat().forEach(h => { if (!seen.has(h.id)) { seen.add(h.id); merged.push(h); } });
      setHazardsList(merged);
    });
  }, [selectedActivityIds.join(","), authHeaders]);

  useEffect(() => {
    if (!taskDetails || !hazardsList.length) return;
    replaceRisk(taskDetails.map(td => {
      const h = hazardsList.find(hz => hz.id === Number(td.hazards));
      return h ? { hazard: h.name, hazard_ar: h.name_ar, severity: h.severity, likelihood: h.likelihood, riskLevel: h.risk_level || "" }
               : { hazard: "", severity: "", likelihood: "", riskLevel: "" };
    }));
    replaceControlMeasures(taskDetails.map(td => {
      const h = hazardsList.find(hz => hz.id === Number(td.hazards));
      return h ? { hazard: h.name, hazard_ar: h.name_ar, additionalControls: h.additionalControlMeasures || "", additionalControls_ar: h.additionalControlMeasures_ar || "" }
               : { hazard: "", hazard_ar: "", additionalControls: "", additionalControls_ar: "" };
    }));
  }, [taskDetails, hazardsList]);

  const buildPayload = (data, status) => ({
    task_id:             task?.id || data.task_id || null,
    project_id:          data.project_id,
    location:            data.location,
    type_of_work:        data.type_of_work,
    task_description:    data.taskDetails.map(td => td.activity).join(", "),
    responsible_user_id: Number(data.supervisor),
    created_by:          userId,
    signed:              status === "submitted" ? 1 : 0,
    signature_data:      null,
    attachment_path:     null,
    ppeRequired:         data.ppeRequired || [],
    ppeOther:            data.ppeOther || "",
    selectedActivities:  data.taskDetails.filter(td => td.activity && td.hazards).map(td => ({
      activity_id: Number(td.activity),
      hazard_id:   Number(td.hazards),
    })),
    status,
  });

  const send = async (payload) => {
    const res = await fetch(`${BASE_URL}/add_risk_assessment.php`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify(payload),
    });
    return res.json();
  };

  const onSubmit = async (data) => {
    setIsSubmitting(true);
    try {
      const result = await send(buildPayload(data, "submitted"));
      if (result.id || result.success) { toast.success("Risk Assessment submitted!"); onCreated(result.id); }
      else toast.error("Failed: " + (result.error || "Unknown error"));
    } catch { toast.error("Unexpected error"); }
    finally { setIsSubmitting(false); }
  };

  const saveDraft = async (data) => {
    try {
      const result = await send(buildPayload(data, "draft"));
      if (result.id || result.success) { toast.success("Draft saved!"); onSavedDraft?.(); }
      else toast.error("Failed to save draft");
    } catch { toast.error("Network error"); }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 pb-8">
      <input type="hidden" {...register("task_id")} />
      <GeneralInfo    register={register} projects={projects} users={users} control={control} task={task} templates={templates} />
      <TaskDetails    register={register} control={control} watch={watch} fields={taskFields} append={append} remove={remove} hazardsList={hazardsList} activitiesList={activitiesList} />
      <RiskEvaluation register={register} riskFields={riskFields} />
      <ControlMeasures controlFields={controlFields} />
      <PPERequired    register={register} />
      <EmergencyPreparedness />
      <div className="flex gap-3 pt-2 sticky bottom-0 bg-white py-4 border-t border-gray-100">
        <button type="button" onClick={handleSubmit(saveDraft)}
          className="flex-1 py-3 border-2 border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all">
          Save Draft
        </button>
        <button type="submit" disabled={isSubmitting}
          className="flex-1 py-3 bg-zinc-900 text-white rounded-xl text-sm font-semibold hover:bg-zinc-800 disabled:opacity-50 transition-all flex items-center justify-center gap-2">
          {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Submitting…</> : "Submit & Assign Team →"}
        </button>
      </div>
    </form>
  );
}

// ─── Main Drawer ────────────────────────────────────────────────────────────
export default function RAFlowDrawer({ open, onClose, task, raStatus, onFlowComplete }) {
  const { isAdmin, teamsLed, can_issue_ptw } = useAuth();
  const { t } = useTranslation();

  // can_issue_ptw comes straight from AuthContext (set at login from the DB flag)
  const canIssuePtw = Boolean(can_issue_ptw);

  const getInitialStep = () => {
    switch (raStatus.status) {
      case "none":        return STEPS.CREATE;
      case "draft":       return STEPS.CREATE;
      case "needs_ack":   return STEPS.ACKNOWLEDGE;
      case "ack_pending": return STEPS.ACKNOWLEDGE;
      case "complete":    return STEPS.COMPLETE;
      case "ptw_issued":  return STEPS.VIEW_PTW;
      default:            return STEPS.CREATE;
    }
  };

  const [currentStep,  setCurrentStep]  = useState(getInitialStep);
  const [createdRAId,  setCreatedRAId]  = useState(raStatus.ra?.id || null);
  const [issuedPTWId,  setIssuedPTWId]  = useState(null);
  const completedInSession = useRef(false);

  useEffect(() => {
    if (completedInSession.current) return;
    setCurrentStep(getInitialStep());
    setCreatedRAId(raStatus.ra?.id || null);
  }, [raStatus.status, raStatus.ra?.id]);

  useEffect(() => {
    if (!open) {
      completedInSession.current = false;
      setIssuedPTWId(null);
    }
  }, [open]);

  // Step defs — PTW step only appears for authorised users on the creator path
  const stepDefs = (() => {
    if (raStatus.status === "ptw_issued") {
      return [{ key: STEPS.VIEW_PTW, label: "PTW Issued" }];
    }
    if (raStatus.status === "needs_ack" || raStatus.status === "ack_pending" || raStatus.status === "complete") {
      const base = [
        { key: STEPS.ACKNOWLEDGE, label: "Acknowledge" },
        { key: STEPS.COMPLETE,    label: "Complete"    },
      ];
      if (canIssuePtw) base.push({ key: STEPS.PTW, label: "Issue PTW" });
      return base;
    }
    const base = [
      { key: STEPS.CREATE,  label: "Create RA"   },
      { key: STEPS.ASSIGN,  label: "Assign Team" },
      { key: STEPS.COMPLETE,label: "Complete"    },
    ];
    if (canIssuePtw) base.push({ key: STEPS.PTW, label: "Issue PTW" });
    return base;
  })();

  const currentStepIndex = stepDefs.findIndex(s => s.key === currentStep);

  const stepTitles = {
    [STEPS.CREATE]:      "Create Risk Assessment",
    [STEPS.ASSIGN]:      "Assign Team Members",
    [STEPS.ACKNOWLEDGE]: "Review & Acknowledge",
    [STEPS.COMPLETE]:    "Assessment Complete",
    [STEPS.PTW]:         "Issue Permit to Work",
    [STEPS.VIEW_PTW]:    "Permit to Work",
  };

  const stepIcons = {
    [STEPS.CREATE]:      <FileText      className="w-4 h-4" />,
    [STEPS.ASSIGN]:      <Users         className="w-4 h-4" />,
    [STEPS.ACKNOWLEDGE]: <ClipboardCheck className="w-4 h-4" />,
    [STEPS.COMPLETE]:    <CheckCircle2  className="w-4 h-4" />,
    [STEPS.PTW]:         <Shield        className="w-4 h-4" />,
    [STEPS.VIEW_PTW]:    <Shield        className="w-4 h-4" />,
  };

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  const activeRaId = createdRAId || raStatus.ra?.id;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          />

          <motion.div
            key="drawer"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed inset-y-0 right-0 z-50 flex flex-col bg-white shadow-2xl"
            style={{ width: "min(680px, 95vw)" }}
          >
            {/* ── Header ── */}
            <div className="flex-none border-b border-gray-100">
              <div className="flex items-center justify-between px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-zinc-900 text-white flex items-center justify-center">
                    {stepIcons[currentStep]}
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">
                      {task.template_name}
                    </p>
                    <h2 className="text-base font-bold text-gray-900 leading-tight">
                      {stepTitles[currentStep]}
                    </h2>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {currentStep !== STEPS.COMPLETE && currentStep !== STEPS.PTW && currentStep !== STEPS.VIEW_PTW && (
                <div className="px-6 pb-4">
                  <StepIndicator steps={stepDefs} currentIndex={currentStepIndex} />
                </div>
              )}
            </div>

            {/* ── Content ── */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <AnimatePresence mode="wait">

                {currentStep === STEPS.CREATE && (
                  <motion.div key="create" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                    <CreateRAForm
                      task={task}
                      onCreated={(raId) => { setCreatedRAId(raId); setCurrentStep(STEPS.ASSIGN); }}
                      onSavedDraft={onClose}
                    />
                  </motion.div>
                )}

                {currentStep === STEPS.ASSIGN && (
                  <motion.div key="assign" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                    <div className="pb-4">
                      <button onClick={() => setCurrentStep(STEPS.CREATE)}
                        className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-4">
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to form
                      </button>
                      <p className="text-sm text-gray-600 bg-green-50 border border-green-200 rounded-xl p-3 mb-4 flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" />
                        RA submitted. Select the team members who will be on-site.
                      </p>
                      <AssignUsersToRA
                        raId={createdRAId}
                        teamId={task.team_id}
                        onAssignmentComplete={() => {
                          completedInSession.current = true;
                          setCurrentStep(STEPS.COMPLETE);
                          onFlowComplete?.();
                        }}
                      />
                    </div>
                  </motion.div>
                )}

                {currentStep === STEPS.ACKNOWLEDGE && (
                  <motion.div key="ack" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                    {raStatus.status === "ack_pending" ? (
                      <div className="flex flex-col items-center justify-center py-16 gap-4 text-center">
                        <div className="w-16 h-16 rounded-full bg-purple-50 border-4 border-purple-200 flex items-center justify-center">
                          <Clock className="w-8 h-8 text-purple-500" />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-gray-900">You're all done!</h3>
                          <p className="text-sm text-gray-500 mt-1 max-w-xs">You've already acknowledged. Waiting for other team members.</p>
                        </div>
                        <button onClick={onClose} className="mt-2 text-sm text-gray-400 hover:text-gray-600">Close</button>
                      </div>
                    ) : (
                      <AcknowledgeForm
                        raId={activeRaId}
                        onComplete={() => {
                          completedInSession.current = true;
                          setCurrentStep(STEPS.COMPLETE);
                          onFlowComplete?.();
                        }}
                        onClose={onClose}
                      />
                    )}
                  </motion.div>
                )}

                {currentStep === STEPS.COMPLETE && (
                  <motion.div key="complete" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
                    <CompletePanel
                      ra={raStatus.ra}
                      canIssuePtw={canIssuePtw}
                      onIssuePtw={() => setCurrentStep(STEPS.PTW)}
                      onClose={onClose}
                    />
                  </motion.div>
                )}

                {currentStep === STEPS.PTW && (
                  <motion.div key="ptw" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
                    {issuedPTWId ? (
                      <PTWIssuedPanel ptwId={issuedPTWId} onClose={onClose} />
                    ) : (
                      <div className="pb-4">
                        <button
                          onClick={() => setCurrentStep(STEPS.COMPLETE)}
                          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors mb-4"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" /> Back
                        </button>
                        <InlinePTWForm
                          raId={activeRaId}
                          onComplete={(ptwId) => {
                            setIssuedPTWId(ptwId);
                            onFlowComplete?.();
                          }}
                        />
                      </div>
                    )}
                  </motion.div>
                )}

                {currentStep === STEPS.VIEW_PTW && (
                  <motion.div key="view_ptw" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}>
                    <InlinePTWView raId={activeRaId} onClose={onClose} />
                  </motion.div>
                )}

              </AnimatePresence>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}