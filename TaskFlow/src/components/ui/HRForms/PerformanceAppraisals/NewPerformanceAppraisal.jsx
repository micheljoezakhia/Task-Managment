import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Label } from "@/components/ui/shadcn_components/label";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { Checkbox } from "@/components/ui/shadcn_components/checkbox";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";

import { ArrowLeft, Save } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import SignaturePad from "./SignaturePad";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

// Word header meta (fixed)
const DOC_CODE = "GE-HR-F03";
const ISSUE_DATE = "05-01-2026";
const EDITION = "1";
const LAST_REVIEW_DATE = "00-00-0000";

const LEFT_COL = [
  {
    section: "Work Quantity",
    items: [
      { key: "amount", en: "Amount", ar: "الكمية" },
      { key: "efficiency", en: "Efficiency", ar: "الفعالية" },
    ],
  },
  {
    section: "Work Quality",
    items: [
      { key: "skills", en: "Skills", ar: "القدرات" },
      { key: "knowledge", en: "Knowledge", ar: "المعرفة" },
      { key: "inter_communication", en: "Inter-Communication", ar: "التواصل الداخلي" },
      { key: "job_progress", en: "Job progress", ar: "التقدم في العمل" },
    ],
  },
  {
    section: "Adaptability",
    items: [
      { key: "new_unusual_situations", en: "New / Unusual Situations", ar: "مواقف غير اعتيادية" },
      { key: "responsiveness", en: "Responsiveness", ar: "استجابة" },
    ],
  },
];

const RIGHT_COL = [
  {
    section: "Work Habits",
    items: [
      { key: "punctuality", en: "Punctuality", ar: "الدقة" },
      { key: "compliance", en: "Compliance", ar: "الالتزام بالتعليمات" },
      { key: "manners", en: "Manners", ar: "الاخلاق" },
      { key: "discipline", en: "Discipline", ar: "الانضباط" },
    ],
  },
  {
    section: "Personal Relation",
    items: [
      { key: "co_workers", en: "Co-Workers", ar: "التعامل مع الزملاء" },
      { key: "appearance", en: "Appearance", ar: "المظهر" },
    ],
  },
];

const RATING_CHOICES = [
  { value: 1, label: "1" },
  { value: 2, label: "2" },
  { value: 3, label: "3" },
  { value: 4, label: "4" },
  { value: 5, label: "5" },
  { value: 6, label: "6" },
  { value: 7, label: "7" },
  { value: 8, label: "8" },
  { value: 9, label: "9" },
  { value: 10, label: "10" },
];

function todayISO() {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function ToggleChoice({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "px-3 py-2 rounded-md border text-sm transition",
        active
          ? "bg-gray-900 text-white border-gray-900"
          : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50",
      ].join(" ")}
      aria-pressed={active}
    >
      {label}
    </button>
  );
}

export default function NewPerformanceAppraisal() {
  const nav = useNavigate();
  const { userId } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [supervisors, setSupervisors] = useState([]);

  const [appraisalType, setAppraisalType] = useState("regular");
  const [employeeId, setEmployeeId] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [appraisalDate, setAppraisalDate] = useState(todayISO());

  const [scores, setScores] = useState({});
  const [overallRating, setOverallRating] = useState("satisfactory");

  const [improvementNotes, setImprovementNotes] = useState("");
  const [trainingPlan, setTrainingPlan] = useState("");

  const [agreeAll, setAgreeAll] = useState(false);
  const [agreeExcept, setAgreeExcept] = useState(false);

  // Both signatures optional - can be added during creation or later by admin
  const [appraiserSignature, setAppraiserSignature] = useState(null);
  const [appraiseeSignature, setAppraiseeSignature] = useState(null);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [teams, setTeams] = useState([]);
  const [teamId, setTeamId] = useState("");

  const allKeys = useMemo(() => {
    const k = [];
    [...LEFT_COL, ...RIGHT_COL].forEach((g) => g.items.forEach((it) => k.push(it.key)));
    return k;
  }, []);

  useEffect(() => {
    if (!teamId) {
      setEmployees([]);
      setSupervisors([]);
      setEmployeeId("");
      setSupervisorId("");
      return;
    }

    const fetchJson = async (url) => {
      const res = await fetch(url, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      return data;
    };

    (async () => {
      try {
        const empData = await fetchJson(`${BASE_URL}/get_users_per_team.php?team_id=${teamId}`);
        const empList = empData?.success && Array.isArray(empData.user_teams) ? empData.user_teams : [];
        setEmployees(empList);

        const adminData = await fetchJson(`${BASE_URL}/get_users_per_team.php?team_id=6`);
        const adminList = adminData?.success && Array.isArray(adminData.user_teams) ? adminData.user_teams : [];

        const leadData = await fetchJson(`${BASE_URL}/get_team_leaders.php?team_id=${teamId}`);
        const leaderList = leadData?.success && Array.isArray(leadData.leaders) ? leadData.leaders : [];

        const merged = [...adminList, ...leaderList];
        const map = new Map();
        merged.forEach((u) => {
          const id = String(u.user_id ?? u.id);
          if (!map.has(id)) map.set(id, u);
        });
        const supList = Array.from(map.values());
        setSupervisors(supList);

        if (supervisorId && !map.has(String(supervisorId))) {
          setSupervisorId("");
        }

        const empMap = new Map(empList.map(u => [String(u.user_id ?? u.id), u]));
        if (employeeId && !empMap.has(String(employeeId))) {
          setEmployeeId("");
        }
      } catch {
        setEmployees([]);
        setSupervisors([]);
      }
    })();
  }, [teamId]);

  useEffect(() => {
    fetch(`${BASE_URL}/get_teams.php`, { credentials: "include" })
      .then(res => res.json())
      .then(data => Array.isArray(data) && setTeams(data))
      .catch(() => setTeams([]));
  }, []);

  useEffect(() => {
    if (agreeAll && agreeExcept) setAgreeExcept(false);
  }, [agreeAll]);

  useEffect(() => {
    if (agreeAll && agreeExcept) setAgreeAll(false);
  }, [agreeExcept]);

  const setScore = (key, val) => {
    setScores((prev) => ({ ...prev, [key]: val }));
  };

  const validate = () => {
    if (!teamId) return "Please select a department.";
    if (!employeeId) return "Please select an employee.";
    if (!supervisorId) return "Please select a supervisor.";
    if (!appraisalDate) return "Please select an appraisal date.";
    if (!overallRating) return "Please select overall rating.";
    for (const k of allKeys) {
      if (typeof scores[k] !== "number") return `Please fill rating for: ${k}`;
    }
    // Signatures are now optional - no validation needed
    return null;
  };

  const handleSubmit = async () => {
    setMessage({ type: "", text: "" });

    const err = validate();
    if (err) {
      setMessage({ type: "error", text: err });
      return;
    }

    const payload = {
      employee_id: Number(employeeId),
      supervisor_id: Number(supervisorId),
      created_by: Number(userId || supervisorId),
      appraisal_type: appraisalType,
      appraisal_date: appraisalDate,
      team_id: Number(teamId),
      overall_rating: overallRating,
      improvement_notes: improvementNotes || null,
      training_plan: trainingPlan || null,
      scores,
      appraisee_agreement: agreeAll ? "agree_all" : agreeExcept ? "agree_except" : null,
      appraiser_signature: appraiserSignature,
      appraisee_signature: appraiseeSignature, // Now included
    };

    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/submit_employee_appraisal.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.success === false) {
        throw new Error(json?.error || "Failed to submit appraisal.");
      }

      setMessage({ type: "success", text: "Appraisal saved successfully." });
      nav("/hr-forms/performance-appraisal");
    } catch (e) {
      setMessage({ type: "error", text: e?.message || "Submit failed." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6">
      <Button
        onClick={() => window.history.back()}
        variant="outline"
        className="flex items-center space-x-2 mb-2"
      >
        <ArrowLeft size={16} />
        <span>Back</span>
      </Button>

      <Card className="mx-auto max-w-6xl">
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src="/images/logo.png"
                alt="Green Essence Logo"
                className="h-12 print:h-10 w-auto object-contain mt-4"
              />
            </div>

            <div className="shrink-0 text-xs text-gray-800 leading-5 text-left">
              <div>
                <span className="font-semibold">Code:</span> {DOC_CODE}
              </div>
              <div>
                <span className="font-semibold">Issue date:</span> {ISSUE_DATE}
              </div>
              <div>
                <span className="font-semibold">Edition:</span> {EDITION}
              </div>
              <div>
                <span className="font-semibold">Last review date:</span> {LAST_REVIEW_DATE}
              </div>
            </div>
          </div>

          <div className="text-center">
            <CardTitle className="text-xl font-semibold mb-2">
              Employee Performance Appraisal
            </CardTitle>
            <div className="mx-auto w-48 h-px bg-gray-300"></div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
         {/* SECTION 1 – Reorganized for Hierarchy */}
<div>
  <div className="font-semibold mb-2">Section 1 – Employee Information</div>
  <div className="rounded-md border bg-white p-4">
    <div className="flex flex-col gap-6">
      
      {/* 1. Primary Filter: Department */}
      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
        <Label className="block mb-2 font-bold text-slate-900">1. Select Department:</Label>
        <Select value={teamId} onValueChange={setTeamId}>
          <SelectTrigger className="bg-white">
            <SelectValue placeholder="Select department" />
          </SelectTrigger>
          <SelectContent>
            {teams.map((t) => (
              <SelectItem key={t.id} value={String(t.id)}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-wider">Required before selecting staff</p>
      </div>

      <Separator />

      {/* 2. Secondary Info: Employee, Supervisor, and Date */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Appraisal Type - Left Column */}
        <div className="space-y-4">
          <div>
            <Label className="block mb-2">Appraisal Type:</Label>
            <div className="flex items-center gap-3">
              <ToggleChoice
                label="Regular"
                active={appraisalType === "regular"}
                onClick={() => setAppraisalType("regular")}
              />
              <ToggleChoice
                label="Trial Period"
                active={appraisalType === "trial"}
                onClick={() => setAppraisalType("trial")}
              />
            </div>
          </div>

          <div>
            <Label className="block mb-2">Appraisal Date:</Label>
            <Input type="date" value={appraisalDate} onChange={(e) => setAppraisalDate(e.target.value)} />
          </div>
        </div>

        {/* Staff Selection - Right Column */}
        <div className="space-y-4">
          <div>
            <Label className="block mb-2">Employee Name:</Label>
            <Select value={employeeId} onValueChange={setEmployeeId} disabled={!teamId}>
              <SelectTrigger className={!teamId ? "bg-gray-50 opacity-60" : ""}>
                <SelectValue placeholder={!teamId ? "Waiting for department..." : "Select employee"} />
              </SelectTrigger>
              <SelectContent>
                {employees.map((u) => (
                  <SelectItem key={u.user_id} value={String(u.user_id)}>
                    {u.username || u.name || `User #${u.user_id}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="block mb-2">Supervisor Name:</Label>
            <Select value={supervisorId} onValueChange={setSupervisorId} disabled={!teamId}>
              <SelectTrigger className={!teamId ? "bg-gray-50 opacity-60" : ""}>
                <SelectValue placeholder={!teamId ? "Waiting for department..." : "Select supervisor"} />
              </SelectTrigger>
              <SelectContent>
                {supervisors.map((u) => (
                  <SelectItem key={u.user_id ?? u.id} value={String(u.user_id ?? u.id)}>
                    {u.username || u.name || `User #${u.user_id ?? u.id}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

      </div>
    </div>
  </div>
</div>
          {/* SECTION 2 */}
          <div>
            <div className="font-semibold mb-2">Section 2 – Performance Ratings</div>
            <div className="rounded-md border border-gray-300 bg-white">
              <div className="grid grid-cols-1 lg:grid-cols-2">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="p-3 border-b border-gray-300 lg:border-b-0 lg:border-r last:border-r-0"
                  >
                    <div className="grid" style={{ gridTemplateColumns: "220px repeat(10, minmax(0, 1fr))" }}>
                      <div className="text-xs text-gray-500" />
                      {RATING_CHOICES.map((c) => (
                        <div
                          key={c.value}
                          className="text-center text-xs text-gray-500 border-l border-gray-300"
                        >
                          {c.label}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2">
                <RatingsColumn groups={LEFT_COL} scores={scores} setScore={setScore} />
                <RatingsColumn groups={RIGHT_COL} scores={scores} setScore={setScore} right />
              </div>
            </div>
          </div>

          {/* OVERALL */}
          <div>
            <div className="font-semibold mb-2">Weighted Overall Performance Ratings</div>
            <div className="rounded-md border bg-white p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <ToggleChoice
                  label="Below Satisfactory"
                  active={overallRating === "below_satisfactory"}
                  onClick={() => setOverallRating("below_satisfactory")}
                />
                <ToggleChoice
                  label="Satisfactory"
                  active={overallRating === "satisfactory"}
                  onClick={() => setOverallRating("satisfactory")}
                />
                <ToggleChoice
                  label="Above Satisfactory"
                  active={overallRating === "above_satisfactory"}
                  onClick={() => setOverallRating("above_satisfactory")}
                />
              </div>
            </div>
          </div>

          {/* SECTION 3 */}
          <div>
            <div className="font-semibold mb-2">Section 3 -</div>
            <div className="rounded-md border bg-white p-4 space-y-4">
              <div>
                <Label className="block mb-2">
                  Indicate competences, skills or other elements to be improved by the employee.
                </Label>
                <Textarea value={improvementNotes} onChange={(e) => setImprovementNotes(e.target.value)} rows={4} />
              </div>

              <Separator />

              <div>
                <Label className="block mb-2">
                  How to improve competences. (Trainings internal - external).
                </Label>
                <Textarea value={trainingPlan} onChange={(e) => setTrainingPlan(e.target.value)} rows={4} />
              </div>
            </div>
          </div>

          {/* SECTION 4 - BOTH SIGNATURES */}
          <div>
            <div className="font-semibold mb-2">Section 4 – Signatures</div>
            <div className="rounded-md border bg-white overflow-hidden">
              <div className="space-y-0">
                {/* Appraiser Row */}
                <div className="grid grid-cols-1 md:grid-cols-[1fr_300px] border-b">
                  <div className="p-3 border-b md:border-b-0 md:border-r">
                    <div className="font-medium text-sm mb-1">1. Appraiser</div>
                    <div className="text-xs text-gray-600">
                      This evaluation represents my considered judgment of the employee's performance during the rating period, and I have discussed this report with the employee
                    </div>
                  </div>
                  <div className="p-3">
                    <SignaturePad 
                      onSave={setAppraiserSignature}
                      label="Appraiser Signature (Optional)"
                      initialSignature={appraiserSignature}
                    />
                  </div>
                </div>

                {/* Appraisee Row */}
                <div className="grid grid-cols-1 md:grid-cols-[1fr_300px]">
                  <div className="p-3 border-b md:border-b-0 md:border-r">
                    <div className="font-medium text-sm mb-2">2. Appraisee</div>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="agree-all"
                          checked={agreeAll}
                          onCheckedChange={(v) => setAgreeAll(Boolean(v))}
                        />
                        <Label htmlFor="agree-all" className="text-xs cursor-pointer">I do agree on the ratings</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="agree-except"
                          checked={agreeExcept}
                          onCheckedChange={(v) => setAgreeExcept(Boolean(v))}
                        />
                        <Label htmlFor="agree-except" className="text-xs cursor-pointer">I do agree on the ratings except on points</Label>
                      </div>
                    </div>
                  </div>
                  <div className="p-3">
                    <SignaturePad 
                      onSave={setAppraiseeSignature}
                      label="Appraisee Signature (Optional)"
                      initialSignature={appraiseeSignature}
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="text-xs text-gray-500 mt-2 italic">
              💡 Both signatures are optional. If not signed now, they can be added later by an administrator.
            </div>
          </div>

          {/* FOOTER */}
          <div className="pt-2">
            <div className="border-t pt-3">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs text-gray-700">
                <div className="md:text-left">
                  <span className="font-semibold">Issued By:</span> HR Dept.
                </div>

                <div className="md:text-center">
                  <div>Mar Elias, Zahleh, T/F +961 8 821 387</div>
                  <div className="mt-1">www.GreenEssenceLebanon.com</div>
                </div>

                <div className="md:text-right">
                  <span className="font-semibold">Approved by:</span> GM
                </div>
              </div>
            </div>
          </div>

          {/* message */}
          {message.text ? (
            <div
              className={[
                "rounded-md border p-3 text-sm",
                message.type === "success"
                  ? "border-green-200 bg-green-50 text-green-800"
                  : "border-red-200 bg-red-50 text-red-800",
              ].join(" ")}
            >
              {message.text}
            </div>
          ) : null}

          {/* actions */}
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" onClick={() => nav("..")} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={saving}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function RatingsColumn({ groups, scores, setScore, right = false }) {
  return (
    <div
      className={[
        "p-3 border-gray-300",
        right ? "" : "lg:border-r",
      ].join(" ")}
    >
      {groups.map((group) => (
        <div key={group.section} className="mb-3 border-b border-gray-300 pb-2">
          <div className="text-sm font-semibold text-gray-800 mb-1">{group.section}</div>

          <div className="space-y-1">
            {group.items.map((item) => (
              <div
                key={item.key}
                className="grid items-center border-t border-gray-300"
                style={{ gridTemplateColumns: "220px repeat(10, minmax(0, 1fr))" }}
              >
                <div className="pr-2 py-2 border-r border-gray-300">
                  <div className="text-sm text-gray-800 leading-tight">{item.en}</div>
                  <div className="text-xs text-gray-500 leading-tight">{item.ar}</div>
                </div>
                {RATING_CHOICES.map((c) => {
                  const checked = Number(scores[item.key]) === c.value;

                  return (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => setScore(item.key, c.value)}
                      aria-pressed={checked}
                      title={`${item.en}: ${c.value}`}
                      className={[
                        "h-8 w-full flex items-center justify-center",
                        "border-l border-gray-300",
                        "text-sm font-semibold",
                        "hover:bg-gray-50 transition",
                      ].join(" ")}
                    >
                      {checked ? "✓" : ""}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}