import { useEffect, useState, useRef } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/shadcn_components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { ArrowLeft, Printer, Pencil } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

/* ---------------- CONSTANTS ---------------- */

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
      { key: "new_unusual_situations", en: "New / unusual Situations", ar: "مواقف غير اعتيادية" },
      { key: "responsiveness", en: "Responsiveness", ar: "استجابة" },
    ],
  },
];

const RIGHT_COL = [
  {
    section: "Work Habits",
    items: [
      { key: "punctuality", en: "Punctuality", ar: "الدقة" },
      { key: "compliance", en: "Compliance", ar: "ألتزام بالتعليمات" },
      { key: "manners", en: "Manners", ar: "الاخلاق" },
      { key: "discipline", en: "Discipline", ar: "الانضباط" },
    ],
  },
  {
    section: "Personal Relation",
    items: [
      { key: "co_workers", en: "Co-Workers", ar: "التواصل مع الزملاء" },
      { key: "appearance", en: "Appearance", ar: "المظهر" },
    ],
  },
];

const RATINGS = Array.from({ length: 10 }, (_, i) => i + 1);
const ratingLabel = (n) => (n === 10 ? "10" : String(n));

/* ---------------- MAIN COMPONENT ---------------- */

export default function ViewPerformanceAppraisal() {
  const { id } = useParams();
  const printRef = useRef(null);

  const navigate = useNavigate();
  const { isAdmin, userId } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [appraisal, setAppraisal] = useState(null);
  const [scores, setScores] = useState({});
    const canEdit = Boolean(
    appraisal &&
    appraisal.locked === 1 &&
    isAdmin
    );
  const agreeAll = appraisal?.appraisee_agreement === "agree_all";
  const agreeExcept = appraisal?.appraisee_agreement === "agree_except";


  useEffect(() => {
    fetch(`${BASE_URL}/get_employee_appraisal.php?id=${id}`, { credentials: "include" })
      .then((res) => res.json())
      .then((data) => {
        if (!data?.success) throw new Error(data?.error || "Failed to load appraisal");
        setAppraisal(data.data.appraisal);
        setScores(data.data.scores || {});
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  // Native browser print
  const handleNativePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Loading appraisal...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-600">{error}</div>
      </div>
    );
  }

  if (!appraisal) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">Appraisal not found.</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">
      {/* SCREEN-ONLY CONTROLS */}
      <div className="print:hidden sticky top-0 z-50 bg-white border-b shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Button
            onClick={() => window.history.back()}
            variant="outline"
            className="flex items-center space-x-2"
          >
            <ArrowLeft size={16} />
            <span>Back</span>
          </Button>

          <div className="flex items-center space-x-3">
  {canEdit && (
    <Button
      onClick={() => navigate("edit")}
      variant="outline"
      className="flex items-center space-x-2"
    >
      <Pencil size={16} />
      <span>Edit</span>
    </Button>
  )}

  <Button
    onClick={handleNativePrint}
    variant="default"
    className="flex items-center space-x-2"
  >
    <Printer size={16} />
    <span>Print</span>
  </Button>
</div>
        </div>
      </div>

      {/* PRINTABLE CONTENT */}
      <div className="p-6 print:p-0">
        <div ref={printRef} className="print-container">
          <Card className="mx-auto max-w-6xl print:max-w-none print:shadow-none print:border-none">
            {/* HEADER */}
            <CardHeader className="pb-4 print:pb-3">
              <div className="flex justify-between items-start mb-4 print:mb-3">
                {/* Logo */}
                <img
                  src="/images/logo.png"
                  alt="Green Essence Logo"
                  className="h-14 print:h-10 w-auto object-contain"
                />

                {/* Meta block */}
                <div className="text-xs text-gray-800 leading-relaxed print:leading-tight text-left">
                  <div><strong>Code:</strong> {DOC_CODE}</div>
                  <div><strong>Issue date:</strong> {ISSUE_DATE}</div>
                  <div><strong>Edition:</strong> {EDITION}</div>
                  <div><strong>Last review date:</strong> {LAST_REVIEW_DATE}</div>
                </div>
              </div>

              {/* Title */}
              <div className="text-center">
                <CardTitle className="text-xl print:text-lg font-semibold mb-2">
                  Employee Performance Appraisal
                </CardTitle>
                <div className="mx-auto w-48 h-px bg-gray-300" />
              </div>

              <div className="text-xs text-gray-500 text-center mt-2 print:mt-1">
                Performance Appraisal #{appraisal.id}
              </div>
            </CardHeader>

            <CardContent className="space-y-6 print:space-y-3">
              <Section title="Section 1 – Employee Information">
                <InfoGrid
                  data={[
                    ["Appraisal type", appraisal.appraisal_type],
                    ["Employee Name", appraisal.employee_name],
                    ["Appraisal Date", appraisal.appraisal_date],
                    ["Supervisor Name", appraisal.supervisor_name],
                    ["Department", appraisal.team_name],
                  ]}
                />
              </Section>

              <Section title="Section 2 – Performance Ratings">
                <div className="border rounded-md print-ratings-table">
                  <RatingHeader />
                  <div className="grid grid-cols-1 lg:grid-cols-2 print:grid-cols-2">
                    <RatingsColumn groups={LEFT_COL} scores={scores} />
                    <RatingsColumn groups={RIGHT_COL} scores={scores} right />
                  </div>
                </div>
              </Section>

              <Section title="Weighted Overall Performance Ratings">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <ToggleChoiceReadOnly
                    label="Below Satisfactory"
                    active={appraisal.overall_rating === "below_satisfactory"}
                  />
                  <ToggleChoiceReadOnly
                    label="Satisfactory"
                    active={appraisal.overall_rating === "satisfactory"}
                  />
                  <ToggleChoiceReadOnly
                    label="Above Satisfactory"
                    active={appraisal.overall_rating === "above_satisfactory"}
                  />
                </div>
              </Section>

              <Section title="Section 3">
                <LabelBlock label="Indicate competences, skills or other elements to be improved by the employee.">
                  {appraisal.improvement_notes || "—"}
                </LabelBlock>

                <Separator className="my-3 print:my-2" />

                <LabelBlock label="How to improve competences. (Trainings internal - external).">
                  {appraisal.training_plan || "—"}
                </LabelBlock>
              </Section>

              <Section title="Section 4 – Signatures">
                <div className="space-y-0 overflow-visible">
                  {/* Appraiser Row */}
                  <div className="grid grid-cols-[1fr_300px] print:grid-cols-[1fr_300px] border-b page-break-avoid">
                    <div className="p-3 border-r">
                      <div className="font-medium text-sm print:text-xs mb-1">1. Appraiser</div>
                      <div className="text-xs print:text-[10px] text-gray-600">
                        This evaluation represents my considered judgment of the employee's performance during the rating period, and I have discussed this report with the employee
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-xs print:text-[10px] text-gray-500 mb-2">Signature</div>
                      {appraisal.appraiser_signature ? (
                        <div className="border rounded-md p-2 bg-gray-50 print:bg-white">
                          <img 
                            src={appraisal.appraiser_signature} 
                            alt="Appraiser Signature" 
                            className="max-h-20 print:max-h-16 mx-auto"
                          />
                          {appraisal.appraiser_signed_at && (
                            <div className="text-[10px] print:text-[8px] text-gray-400 text-center mt-1">
                              {new Date(appraisal.appraiser_signed_at).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="h-20 print:h-16 border-b border-gray-400" />
                      )}
                    </div>
                  </div>

                  {/* Appraisee Row */}
                  <div className="grid grid-cols-[1fr_300px] print:grid-cols-[1fr_300px] page-break-avoid">
                    <div className="p-3 border-r">
                      <div className="font-medium text-sm print:text-xs mb-2">2. Appraisee</div>

                      <div className="space-y-2 print:space-y-1">
                        {/* Agree all */}
                        <div className="flex items-center gap-2 text-xs print:text-[10px]">
                          <div className="w-4 h-4 print:w-3 print:h-3 border border-gray-400 rounded-sm flex items-center justify-center flex-shrink-0">
                            {appraisal?.appraisee_agreement === "agree_all" && "✓"}
                          </div>
                          <span>I do agree on the ratings</span>
                        </div>

                        {/* Agree except */}
                        <div className="flex items-center gap-2 text-xs print:text-[10px]">
                          <div className="w-4 h-4 print:w-3 print:h-3 border border-gray-400 rounded-sm flex items-center justify-center flex-shrink-0">
                            {appraisal?.appraisee_agreement === "agree_except" && "✓"}
                          </div>
                          <span>I do agree on the ratings except on points</span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3">
                      <div className="text-xs print:text-[10px] text-gray-500 mb-2">Signature</div>
                      {appraisal.appraisee_signature ? (
                        <div className="border rounded-md p-2 bg-gray-50 print:bg-white">
                          <img 
                            src={appraisal.appraisee_signature} 
                            alt="Appraisee Signature" 
                            className="max-h-20 print:max-h-16 mx-auto"
                          />
                          {appraisal.appraisee_signed_at && (
                            <div className="text-[10px] print:text-[8px] text-gray-400 text-center mt-1">
                              {new Date(appraisal.appraisee_signed_at).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="h-20 print:h-16 border-b border-gray-400" />
                      )}
                    </div>
                  </div>
                </div>
              </Section>

              {/* FOOTER */}
              <div className="border-t pt-3 print:pt-2 text-xs text-gray-700 grid grid-cols-3 gap-2">
                <div><strong>Issued By:</strong> HR Dept.</div>
                <div className="text-center">
                  Mar Elias, Zahleh, T/F +961 8 821 387
                  <div>www.GreenEssenceLebanon.com</div>
                </div>
                <div className="text-right"><strong>Approved by:</strong> GM</div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* ---------------- SUB COMPONENTS ---------------- */

function Section({ title, children }) {
  return (
    <div className="page-break-avoid">
      <div className="font-semibold mb-2 print:mb-1 text-sm print:text-xs">{title}</div>
      <div className="border rounded-md p-4 print:p-3 space-y-4 print:space-y-2 bg-white">
        {children}
      </div>
    </div>
  );
}

function InfoGrid({ data }) {
  return (
    <div className="grid grid-cols-3 gap-4 print:gap-2 text-sm print:text-xs">
      {data.map(([label, value]) => (
        <div key={label} className="page-break-avoid">
          <div className="text-gray-500 mb-1">{label}</div>
          <div className="font-medium">{value || "—"}</div>
        </div>
      ))}
    </div>
  );
}

function LabelBlock({ label, children }) {
  return (
    <div className="page-break-avoid">
      <div className="text-sm print:text-xs font-medium mb-1">{label}</div>
      <div className="border rounded-md p-3 print:p-2 bg-gray-50 text-sm print:text-xs min-h-[60px] print:min-h-[40px]">
        {children}
      </div>
    </div>
  );
}

function RatingHeader() {
  return (
    <div className="grid grid-cols-2 border-b page-break-avoid">
      {[0, 1].map((i) => (
        <div key={i} className="p-3 print:p-2 border-r last:border-r-0">
          <div className="grid" style={{ gridTemplateColumns: "180px repeat(10, 1fr)" }}>
            <div />
            {RATINGS.map((n) => (
              <div key={n} className="text-xs print:text-[10px] text-center border-l font-medium">
                {ratingLabel(n)}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function RatingsColumn({ groups, scores, right }) {
  return (
    <div className={`p-3 print:p-2 ${right ? "" : "border-r"}`}>
      {groups.map((group) => (
        <div key={group.section} className="mb-3 print:mb-2 page-break-avoid">
          <div className="font-semibold text-sm print:text-xs mb-1">{group.section}</div>
          {group.items.map((item) => (
            <div
              key={item.key}
              className="grid border-t page-break-avoid"
              style={{ gridTemplateColumns: "180px repeat(10, 1fr)" }}
            >
              <div className="pr-2 py-2 print:py-1 border-r">
                <div className="text-sm print:text-[11px] leading-tight">{item.en}</div>
                <div className="text-xs print:text-[9px] text-gray-500 leading-tight">{item.ar}</div>
              </div>
              {RATINGS.map((n) => (
                <div 
                  key={n} 
                  className="flex items-center justify-center border-l text-sm print:text-xs font-bold"
                >
                  {Number(scores[item.key]) === n ? "✓" : ""}
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function ToggleChoiceReadOnly({ label, active }) {
  return (
    <div
      className={[
        "px-3 py-2 rounded-md border text-sm transition text-center",
        active
          ? "bg-gray-900 text-white border-gray-900"
          : "bg-white text-gray-700 border-gray-200",
      ].join(" ")}
    >
      {label}
    </div>
  );
}