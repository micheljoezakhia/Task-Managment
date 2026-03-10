import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "../../shadcn_components/button";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;


export default function PTWList() {
  const { t } = useTranslation();
  const { id } = useParams();
  const riskAssessmentId = Number(id);
  const { authHeaders } = useAuth();

  const [ptws, setPtws] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!riskAssessmentId) {
      setError("Missing risk assessment ID");
      setLoading(false);
      return;
    }

    fetch(
      `${BASE_URL}/get_ptws_by_risk_assessment.php?risk_assessment_id=${riskAssessmentId}`,
      {
        headers: {
          ...authHeaders,
        },
      }
    )
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setPtws(data.ptws);
          setError(null);
        } else {
          setError(data.error || "Failed to fetch PTWs");
        }
        setLoading(false);
      })
      .catch(() => {
        setError("Network error while fetching PTWs");
        setLoading(false);
      });
  }, [riskAssessmentId, authHeaders]);

  if (loading)
    return (
      <div className="flex justify-center items-center py-20 text-gray-600 text-lg font-medium">
        Loading PTWs...
      </div>
    );

  if (error)
    return (
      <div
        role="alert"
        className="max-w-4xl mx-auto p-4 bg-red-50 border border-red-400 text-red-700 rounded-md my-6"
      >
        <strong className="font-semibold">Error:</strong> {error}
      </div>
    );

  if (ptws.length === 0)
    return (
      <div className="max-w-4xl mx-auto p-6 bg-yellow-50 border border-yellow-300 rounded-md text-yellow-700 my-6 text-center">
        {t("no_ptws_found")}
      </div>
    );

 return (
  <section className="max-w-6xl mx-auto p-6 bg-white border border-gray-200 rounded-lg shadow-md">
    <h2 className="text-3xl font-semibold text-gray-900 mb-8 border-b pb-3">
      {t("ptw_for_risk_assessment", { id: riskAssessmentId })}
    </h2>

    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse">
        <thead className="bg-gray-100">
          <tr>
            {[
              "ptw_id",
              "issued_by",
              "created_at",
              "status",
              "start_end",
              "actions",
            ].map((key) => (
              <th
                key={key}
                className="border border-gray-300 px-4 py-3 text-left text-sm font-medium text-gray-700 uppercase tracking-wide select-none"
              >
                {t(key)}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {ptws.map((ptw) => (
            <tr
              key={ptw.id}
              className="hover:bg-gray-50 transition-colors duration-150"
            >
              <td className="border border-gray-300 px-4 py-2 text-sm text-gray-800 font-mono">
                {ptw.id}
              </td>
              <td className="border border-gray-300 px-4 py-2 text-sm text-gray-800">
                {ptw.issued_by_username || ptw.issued_by_user_id}
              </td>
              <td className="border border-gray-300 px-4 py-2 text-sm text-gray-600 whitespace-nowrap">
                {new Date(ptw.created_at).toLocaleString()}
              </td>
              <td className="border border-gray-300 px-4 py-2 text-sm font-semibold">
                <span
                  className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                    ptw.status === "Approved"
                      ? "bg-green-100 text-green-800"
                      : ptw.status === "Draft"
                      ? "bg-yellow-100 text-yellow-800"
                      : ptw.status === "Closed"
                      ? "bg-red-100 text-red-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  {t(ptw.status.toLowerCase())}
                </span>
              </td>
              <td className="border border-gray-300 px-4 py-2 text-sm text-gray-700">
                <div>
                  <time dateTime={ptw.start_datetime || ""}>
                    {ptw.start_datetime
                      ? new Date(ptw.start_datetime).toLocaleString()
                      : t("not_set")}
                  </time>
                </div>
                <div>
                  <time dateTime={ptw.end_datetime || ""}>
                    {ptw.end_datetime
                      ? new Date(ptw.end_datetime).toLocaleString()
                      : t("not_set")}
                  </time>
                </div>
              </td>
              <td className="border border-gray-300 px-4 py-2 text-sm">
                <Button asChild variant="default" size="sm">
                  <Link to={`/safety/ptw/${ptw.id}`}>{t("view_ptw")}</Link>
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);

}
