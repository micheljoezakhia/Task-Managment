import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, CheckCircle2, Clock4, Search, Check, ChevronsUpDown } from "lucide-react";
import { Button } from "../../shadcn_components/button";
import { useTranslation } from "react-i18next";
import { Popover, PopoverTrigger, PopoverContent } from "../../shadcn_components/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "../../shadcn_components/command";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function RiskAssessmentList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { userId, isAdmin, teamsLed } = useAuth();

  const [riskAssessments, setRiskAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [raLoadingMap, setRaLoadingMap] = useState({}); // Tracks loading per RA

  // Filters
  const [raIdFilter, setRaIdFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);

  // Fetch risk assessments list
  useEffect(() => {
    if (!userId) return;

    const params = new URLSearchParams();
    params.append("user_id", userId);
    params.append("is_admin", isAdmin ? 1 : 0);
    if (teamsLed?.length) params.append("teams_led", teamsLed.join(","));

    fetch(`${BASE_URL}/get_risk_assessments.php?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        setRiskAssessments(data);
        setLoading(false);
      })
      .catch((e) => {
        console.error("Failed to load RAs:", e);
        setLoading(false);
      });
  }, [userId, isAdmin, teamsLed]);

  // Filter logic
  const visibleRAs = riskAssessments.filter((ra) => {
    if (!(isAdmin || teamsLed?.length) && ra.is_submitted) return false;
    if (raIdFilter && !String(ra.id).includes(raIdFilter.trim())) return false;
    if (projectFilter && ra.project_name !== projectFilter) return false;
    if (typeFilter && ra.type_of_work_name !== typeFilter) return false;
    if (dateFilter) {
      const filterDate = new Date(dateFilter);
      if (!isNaN(filterDate)) {
        const raDate = new Date(ra.created_at).toISOString().slice(0, 10);
        if (raDate !== dateFilter) return false;
      }
    }
    return true;
  });

  const uniqueProjects = [...new Set(riskAssessments.map((ra) => ra.project_name))];
  const uniqueTypes = [...new Set(riskAssessments.map((ra) => ra.type_of_work_name))];

  // Handle RA click with lazy-loading assigned users
const handleRaClick = async (ra) => {
  if (ra.status === "draft") {
    navigate(`/safety/risk-assessment/edit/${ra.id}`);
    return;
  }

  if (raLoadingMap[ra.id]) return;
  setRaLoadingMap((prev) => ({ ...prev, [ra.id]: true }));

  try {
    const res = await fetch(`${BASE_URL}/get_users_for_ra.php?ra_id=${ra.id}`);
    const data = await res.json();
    const assignedUserIds = data.success ? data.users.map(u => Number(u.id)) : [];

    // Log for debugging
    console.log("RA ID:", ra.id);
    console.log("Assigned Users:", assignedUserIds);
    console.log("Current User ID:", userId, "type:", typeof userId);

    if (assignedUserIds.includes(Number(userId))) {
      console.log("→ Going to acknowledgment page");
      navigate(`/safety/report/${ra.id}`);
    } else if (isAdmin || teamsLed?.length) {
      console.log("→ Going to submissions page");
      navigate(`/safety/risk-assessment/submissions/${ra.id}`);
    } else {
      console.log("→ Fallback to acknowledgment page");
      navigate(`/safety/report/${ra.id}`);
    }
  } catch (e) {
    console.error(`Failed to fetch assigned users for RA ${ra.id}:`, e);
    toast.error("Failed to determine access. Please try again.");
  } finally {
    setRaLoadingMap((prev) => ({ ...prev, [ra.id]: false }));
  }
};


  if (loading) {
    return (
      <div className="flex justify-center items-center h-32">
        <Loader2 className="animate-spin text-gray-600" />
        <span className="ml-2 text-gray-600">{t("loading_risk_assessments")}</span>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <h2 className="text-2xl font-bold mb-4 text-gray-800">{t("risk_assessments")}</h2>

      {/* Filter Toolbar */}
      <div className="sticky top-0 bg-white z-10 p-4 mb-6 border rounded-xl shadow-sm flex flex-wrap gap-4 items-center">
        {/* RA ID Search */}
        <div className="relative flex items-center">
          <Search className="absolute left-3 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by RA ID..."
            value={raIdFilter}
            onChange={(e) => setRaIdFilter(e.target.value)}
            className="pl-9 pr-3 py-2 border rounded-lg bg-gray-50 text-sm focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Project Dropdown */}
        <Popover open={projectDropdownOpen} onOpenChange={setProjectDropdownOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" role="combobox" className="w-[240px] justify-between text-sm">
              {projectFilter || t("all_projects")}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[240px] p-0">
            <Command>
              <CommandInput placeholder={t("search_project")} />
              <CommandList>
                <CommandEmpty>{t("no_project_found")}</CommandEmpty>
                <CommandGroup>
                  <CommandItem
                    value=""
                    onSelect={() => {
                      setProjectFilter("");
                      setProjectDropdownOpen(false);
                    }}
                  >
                    {t("all_projects")}
                    <Check className={cn("ml-auto h-4 w-4", projectFilter === "" ? "opacity-100" : "opacity-0")} />
                  </CommandItem>
                  {uniqueProjects.map((project) => (
                    <CommandItem
                      key={project}
                      value={project || "Unknown"}
                      onSelect={() => {
                        setProjectFilter(project);
                        setProjectDropdownOpen(false);
                      }}
                    >
                      {project || "Unknown"}
                      <Check className={cn("ml-auto h-4 w-4", projectFilter === project ? "opacity-100" : "opacity-0")} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        {/* Type Dropdown */}
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="border rounded-lg px-3 py-2 bg-gray-50 text-sm focus:ring-2 focus:ring-blue-500"
        >
          <option value="">{t("all_types")}</option>
          {uniqueTypes.map((type) => (
            <option key={type} value={type}>
              {type || "N/A"}
            </option>
          ))}
        </select>

        {/* Date Filter */}
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="border rounded-lg px-3 py-2 bg-gray-50 text-sm focus:ring-2 focus:ring-blue-500"
        />

        {/* Clear Filters */}
        <button
          onClick={() => {
            setRaIdFilter("");
            setProjectFilter("");
            setTypeFilter("");
            setDateFilter("");
          }}
          className="ml-auto text-sm px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200"
        >
          {t("clear_filters")}
        </button>
      </div>

      {/* RA Cards */}
      {visibleRAs.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleRAs.map((ra) => (
            <div
              key={ra.id}
              onClick={() => handleRaClick(ra)}
              className="cursor-pointer border rounded-2xl p-5 shadow-sm hover:shadow-md transition bg-white"
            >
              <div className="flex justify-between items-start mb-2">
                <h3 className="font-semibold text-lg text-gray-800">RA #{ra.id}</h3>
                <span
                  className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                    ra.status === "draft"
                      ? "bg-yellow-100 text-yellow-800"
                      : ra.status === "submitted"
                      ? "bg-green-100 text-green-800"
                      : "bg-gray-200 text-gray-600"
                  }`}
                >
                  {ra.status}
                </span>
              </div>

              <p className="text-sm text-gray-700">
                <strong>{t("type_of_work")}:</strong> {ra.type_of_work_name || "N/A"}
              </p>
              <p className="text-sm text-gray-700">
                <strong>{t("project")}:</strong> {ra.project_name || t("project")}
              </p>
              <p className="text-sm text-gray-700">
  <strong>{t("created_by")}:</strong> {ra.created_by_name || "Unknown"}
</p>
              <p className="text-sm text-gray-500 mb-2">
                <strong>{t("date")}:</strong> {new Date(ra.created_at).toLocaleDateString()}
              </p>

              <div className="flex items-center text-sm font-medium mt-2">
                {ra.expected_count > 0 && ra.submitted_count === ra.expected_count ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-green-600 mr-1" />
                    <span className="text-green-700">{t("reports_submitted")}</span>
                  </>
                ) : (
                  <>
                    <Clock4 className="w-4 h-4 text-red-600 mr-1" />
                    <span className="text-red-700">{t("pending_reports")}</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center text-gray-500 mt-10">{t("no_risk_assessments")}</div>
      )}
    </div>
  );
}
