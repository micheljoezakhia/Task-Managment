import React, { useEffect, useState } from "react";
import { CheckCircle, Rocket, Folder } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ProjectSummary() {
  const { t } = useTranslation();
  const { isAdmin, teamIds } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${BASE_URL}/get_projects.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAdmin, teamIds }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.projects)) {
          setProjects(data.projects);
        } else {
          setProjects([]);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching projects:", err);
        setProjects([]);
        setLoading(false);
      });
  }, [isAdmin, teamIds]);

  if (loading) return <div>{t("dashboard_loading_summary")}</div>;

  const totalProjects = projects.length;
  const activeProjects = projects.filter(p => p.isActive === 1 || p.isActive === "1").length;
  const completedProjects = projects.filter(p => p.status === "Completed").length;
  const activePercentage = totalProjects ? (activeProjects / totalProjects) * 100 : 0;
  const completedPercentage = totalProjects ? (completedProjects / totalProjects) * 100 : 0;

  return (
    <div className="p-6 bg-white text-gray-900 rounded-xl shadow max-w-md mx-auto">
      <h2 className="text-2xl font-semibold mb-6 flex items-center gap-2">
        <Folder className="w-6 h-6 text-gray-700" />
        {t("project_summary_title")}
      </h2>

      <div className="mb-6">
        <div className="flex justify-between mb-1 text-sm font-medium">
          <span>{t("project_summary_total")}</span>
          <span>{totalProjects}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className="bg-gray-700 h-3 rounded-full transition-all duration-1000"
            style={{ width: "100%" }}
          />
        </div>
      </div>

      <div className="mb-6">
        <div className="flex justify-between mb-1 items-center text-sm font-medium">
          <span className="flex items-center gap-1 text-gray-700">
            <Rocket className="w-5 h-5" />
            {t("project_summary_active")}
          </span>
          <span>{activeProjects}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className="bg-gray-700 h-3 rounded-full transition-all duration-1000"
            style={{ width: `${activePercentage}%` }}
          />
        </div>
      </div>

      <div>
        <div className="flex justify-between mb-1 items-center text-sm font-medium">
          <span className="flex items-center gap-1 text-gray-700">
            <CheckCircle className="w-5 h-5" />
            {t("project_summary_completed")}
          </span>
          <span>{completedProjects}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className="bg-gray-700 h-3 rounded-full transition-all duration-1000"
            style={{ width: `${completedPercentage}%` }}
          />
        </div>
      </div>
    </div>
  );
}
