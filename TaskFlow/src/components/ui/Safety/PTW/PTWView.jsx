import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "../../shadcn_components/button";
import { Loader2, ArrowLeft, Printer, CheckCircle, XCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";
const BASE_URL = import.meta.env.VITE_API_BASE_URL;


export default function PTWView() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { authHeaders } = useAuth();
  const [ptw, setPtw] = useState(null);
  const [hazards, setHazards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return setError("Missing PTW ID") || setLoading(false);

    fetch(`${BASE_URL}/get_ptw_details.php?id=${id}`, { headers: authHeaders })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setPtw(data.ptw);
          setHazards(data.hazards || []);
          setError(null);
        } else setError(data.error || "Fetch failed");
      })
      .catch(() => setError("Network error"))
      .finally(() => setLoading(false));
  }, [id, authHeaders]);

  if (loading)
    return (
      <section className="flex flex-col items-center justify-center h-40 text-gray-500" aria-busy="true" aria-live="polite">
        <Loader2 className="animate-spin w-8 h-8 mb-2" />
        <p className="text-base font-semibold">Loading...</p>
      </section>
    );

  if (error)
    return (
      <section role="alert" className="max-w-md mx-auto p-3 bg-red-100 text-red-700 rounded my-4 text-sm">
        <strong>Error:</strong> {error}
      </section>
    );

  if (!ptw)
    return <p className="max-w-md mx-auto p-3 text-center text-gray-600 text-sm">PTW details not found.</p>;

  const statusColors = {
    approved: "bg-green-200 text-green-800",
    pending: "bg-yellow-200 text-yellow-800",
    rejected: "bg-red-200 text-red-800",
  };
  const statusClass = statusColors[ptw.status?.toLowerCase()] || "bg-gray-200 text-gray-800";

  const formatDate = (d) => (d ? new Date(d).toLocaleDateString() : "-");

  return (
  <main className="max-w-md mx-auto p-5 space-y-5 print:p-0 print:max-w-full font-sans text-gray-800">
    {/* Back Button - Top Left */}
    <Button
      variant="ghost"
      size="sm"
      onClick={() => window.history.back()}
      className="mb-4 sm:mb-6 hover:bg-gray-100 print:hidden"
      aria-label={t("back")}
    >
      <ArrowLeft className="h-4 w-4 mr-2" />
      Back to Submissions
    </Button>

    {/* Header */}
    <header className="flex items-center justify-between text-sm font-semibold print:hidden">
      <h1 tabIndex={-1} className="text-lg font-bold select-none flex-1 text-center">
        {t("ptw_number", { id: ptw.id })}
      </h1>
      <Button
        variant="outline"
        onClick={() => window.print()}
        aria-label={t("print_ptw")}
        className="flex items-center gap-1 rounded-md px-2 py-1 shadow-sm hover:bg-gray-100 transition-colors"
      >
        <Printer className="w-4 h-4" />
        {t("print")}
      </Button>
    </header>

    {/* PTW Summary */}
    <section className="text-sm text-gray-800 grid grid-cols-2 gap-3">
      <div className="px-1 py-0.5"><strong>{t("risk_assessment")}:</strong> {ptw.risk_assessment_id || t("not_set")}</div>
      <div className="px-1 py-0.5"><strong>{t("issued_by")}:</strong> {ptw.issued_by_username || ptw.issued_by_name || t("not_set")}</div>
      <div className="px-1 py-0.5"><strong>{t("location")}:</strong> {ptw.location || t("not_set")}</div>
      <div className="px-1 py-0.5"><strong>{t("type_of_work")}:</strong> {ptw.type_of_work_name || t("not_set")}</div>
      <div className="px-1 py-0.5"><strong>{t("start")}:</strong> {formatDate(ptw.start_datetime)}</div>
      <div className="px-1 py-0.5"><strong>{t("end")}:</strong> {formatDate(ptw.end_datetime)}</div>
      <div className="px-1 py-0.5">
        <strong>{t("status")}:</strong>{" "}
        <span className={`inline-block px-2 rounded text-xs font-semibold ${statusClass}`}>
          {ptw.status || t("not_set")}
        </span>
      </div>
      <div className="px-1 py-0.5"><strong>{t("preliminary_visit")}:</strong> {ptw.preliminary_site_visit ? t("yes") : t("no")}</div>
      <div className="px-1 py-0.5"><strong>{t("coactivity_risks")}:</strong> {ptw.co_activity_risks_addressed ? t("yes") : t("no")}</div>
      <div className="px-1 py-0.5"><strong>{t("emergency_measures")}:</strong> {ptw.emergency_measures_defined ? t("yes") : t("no")}</div>
    </section>

    {/* Notes */}
    <section className="text-sm text-gray-700 whitespace-pre-line max-h-20 overflow-auto border border-gray-200 rounded p-3 bg-gray-50">
      <strong>{t("notes")}:</strong> {ptw.notes || t("no_notes")}
    </section>

    {/* Hazards */}
    <section className="text-sm text-gray-700 max-h-36 overflow-auto border border-gray-200 rounded p-3 bg-gray-50">
      <strong>{t("hazards")}:</strong>
      {hazards.length === 0 ? (
        <p className="italic text-gray-500 mt-1">{t("none")}</p>
      ) : (
        <ul className="space-y-1 mt-1">
          {hazards.map(({ id, hazard_name, approved }) => (
            <li
              key={id}
              className="flex items-center justify-between px-2 py-1 rounded cursor-default hover:bg-gray-100 transition-colors"
              title={hazard_name}
            >
              <span>{hazard_name || `${t("hazard")} #${id}`}</span>
              {approved ? (
                <CheckCircle className="w-4 h-4 text-green-600" aria-label={t("approved")} />
              ) : (
                <XCircle className="w-4 h-4 text-red-600" aria-label={t("not_approved")} />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  </main>
);

}