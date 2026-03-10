import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardHeader, CardContent } from "../../shadcn_components/card";
import { Button } from "../../shadcn_components/button";
import { Separator } from "../../shadcn_components/separator";
import { useAuth } from "@/hooks/useAuth";
import { Tooltip } from "../../shadcn_components/tooltip";
import { Plus } from "lucide-react";
import {
  ArrowLeft,
  FileCheck2,
  UserCheck,
  UserX,
  Loader2,
} from "lucide-react";
import PTWList from "../PTW/PTWList";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;


export default function RiskAssessmentSubmissions() {
  const { t } = useTranslation(); 
  const { id } = useParams();
  const { isAdmin, userId, teamsLed } = useAuth();
  const { can_issue_ptw } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState([]);
  const [submittedCount, setSubmittedCount] = useState(0);
  const [expectedCount, setExpectedCount] = useState(0);

  useEffect(() => {
    if (!isAdmin && (!teamsLed || teamsLed.length === 0)) {
      navigate("/unauthorized");
      return;
    }

    const params = new URLSearchParams({
      id,
      user_id: userId,
      role: isAdmin ? "admin" : "teamLeader",
      teams_led: (teamsLed || []).join(","),
    });

    fetch(
      `${BASE_URL}/get_submitted_reports.php?${params.toString()}`
    )
      .then((res) => res.json())
      .then((data) => {
        setSubmissions(data.reports || []);
        setSubmittedCount(data.submitted_count || 0);
        setExpectedCount(data.expected_count || 0);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch submissions:", err);
        setLoading(false);
      });
  }, [id, isAdmin, userId, teamsLed, navigate]);

  const submitted = submissions.filter((u) => u.submitted);
  const notSubmitted = submissions.filter((u) => !u.submitted);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-40 text-gray-500">
        <Loader2 className="animate-spin w-6 h-6 mb-2" />
        <span className="font-medium">Loading submissions...</span>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-10">
      {/* Back Button */}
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
      <div className="text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          {t("risk_assessment_submissions")}
        </h1>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <Card className="bg-white border border-gray-200 shadow rounded-2xl text-center p-6">
          <CardContent>
            <p className="text-sm uppercase text-gray-500 font-medium mb-1">
              {t("total_assigned")}
            </p>
            <p className="text-4xl font-bold text-blue-600 flex items-center justify-center gap-2">
              <UserCheck className="w-5 h-5" />
              {expectedCount}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-white border border-gray-200 shadow rounded-2xl text-center p-6">
          <CardContent>
            <p className="text-sm uppercase text-gray-500 font-medium mb-1">
              {t("submitted_reports")}
            </p>
            <p className="text-4xl font-bold text-green-600 flex items-center justify-center gap-2">
              <FileCheck2 className="w-5 h-5" />
              {submittedCount}
            </p>
          </CardContent>
        </Card>
      </div>

      <Separator />

      {/* Submitted Reports */}
      <section>
        <h2 className="text-xl sm:text-2xl font-semibold mb-4 text-gray-800">
          {t("submitted_reports")}
        </h2>

        {submitted.length === 0 ? (
          <p className="text-gray-500 italic">{t("no_reports_submitted_yet")}</p>
        ) : (
          <div className="space-y-4">
            {submitted.map((submission) => (
              <Card
                key={submission.report_id}
                className="border border-gray-200 shadow-md rounded-xl transition hover:shadow-lg"
              >
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center p-4">
                  <div className="space-y-1">
                    <h3 className="text-lg font-medium text-gray-900">
                      {submission.username}
                    </h3>
                    <Tooltip
                      content="Date and time when report was submitted"
                      side="top"
                    >
                      <p className="text-sm text-gray-500">
                        {t("submitted_at")}{" "}
                        <time dateTime={submission.submitted_at}>
                          {new Date(submission.submitted_at).toLocaleString()}
                        </time>
                      </p>
                    </Tooltip>
                  </div>
                  <div className="mt-4 md:mt-0">
                    <Button
                      onClick={() =>
                        navigate(
                          `/safety/risk-assessment/${id}/reports/${submission.report_id}`
                        )
                      }
                      className="whitespace-nowrap"
                    >
                      {t("view_report")}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Not Submitted */}
      {notSubmitted.length > 0 && (
        <section>
          <Separator />
          <h2 className="text-xl sm:text-2xl font-semibold mt-10 mb-4 text-gray-800">
           {t("users_yet_to_submit")}
          </h2>
          <ul className="divide-y divide-gray-200 border border-gray-200 rounded-xl overflow-hidden shadow-sm">
            {notSubmitted.map((user) => (
              <li
                key={user.user_id}
                className="flex items-center justify-between px-6 py-4 bg-white hover:bg-gray-50 transition"
              >
                <span className="font-medium text-gray-900">
                  {user.username}
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium text-yellow-800 bg-yellow-100 rounded-full">
                  <UserX className="w-3.5 h-3.5" />
                  {t("pending")}
                </span>
              </li>
            ))}
          </ul>
        </section>
        
      )}
      <PTWList />
{can_issue_ptw && (
  <div className="flex justify-center">
    <Button
      variant="default"
      onClick={() => navigate(`/safety/ptw/create/${id}`)}
      className="flex items-center gap-2 px-6 py-7 text-lg font-semibold 
                 bg-zinc-500 text-white shadow-lg rounded-lg
                 hover:bg-gray-700 focus:outline-none focus:ring-4 focus:ring-blue-400
                 focus:ring-offset-2 transition-all duration-200 "
    >
      <Plus className="w-5 h-5" />
      {t("generate_ptw")}
    </Button>
  </div>
)}
    </div>
    
  );
}