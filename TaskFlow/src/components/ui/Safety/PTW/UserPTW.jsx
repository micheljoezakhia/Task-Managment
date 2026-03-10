import { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "../../shadcn_components/card";
import { Skeleton } from "../../shadcn_components/skeleton";
import { useNavigate } from "react-router-dom";
import { Button } from "../../shadcn_components/button";
import { MapPinIcon, CalendarDaysIcon, UserIcon, DocumentTextIcon } from "@heroicons/react/24/outline";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function UserPTWs() {
  const [t] = useTranslation(); 
  const { userId } = useAuth();
  const [ptws, setPtws] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Filters
  const [projectFilter, setProjectFilter] = useState("");
  const [typeOfWorkFilter, setTypeOfWorkFilter] = useState("");

  useEffect(() => {
    if (!userId) return;

    fetch(`${BASE_URL}/get_ptws_for_user.php?user_id=${userId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setPtws(data.ptws);
        else console.error(data.error);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [userId]);

  const filteredPTWs = useMemo(() => {
    return ptws.filter(ptw => {
      const matchProject = projectFilter
        ? ptw.project_name?.toLowerCase().includes(projectFilter.toLowerCase())
        : true;

      const matchTypeOfWork = typeOfWorkFilter
        ? ptw.type_of_work_name?.toLowerCase().includes(typeOfWorkFilter.toLowerCase())
        : true;

      return matchProject && matchTypeOfWork;
    });
  }, [ptws, projectFilter, typeOfWorkFilter]);

  if (loading) {
    return (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-lg bg-zinc-200" />
        ))}
      </div>
    );
  }

  if (ptws.length === 0) {
    return (
      <p className="text-center text-zinc-500 mt-16 text-lg font-medium select-none">
        {t("no_issued_permits")}
      </p>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-4 py-8 bg-white rounded-lg shadow-sm">
      <h1 className="text-3xl font-semibold text-black mb-8 tracking-tight select-none">
        {t("your_permits")}
      </h1>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <input
          type="text"
          placeholder={t("filter_by_project")}
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="border rounded-lg px-3 py-2 w-full sm:w-1/2"
        />
        <input
          type="text"
          placeholder={t("filter_by_type_of_work")}
          value={typeOfWorkFilter}
          onChange={(e) => setTypeOfWorkFilter(e.target.value)}
          className="border rounded-lg px-3 py-2 w-full sm:w-1/2"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {filteredPTWs.length > 0 ? (
          filteredPTWs.map((ptw) => (
            <Card
              key={ptw.ptw_id}
              className="cursor-pointer bg-white border border-zinc-300 rounded-lg shadow-sm hover:shadow-md transition-shadow duration-200"
              tabIndex={0}
              onClick={() => navigate(`/safety/ptw/${ptw.ptw_id}`)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  navigate(`/safety/ptw/${ptw.ptw_id}`);
                }
              }}
              aria-label={`${t("your_permits")} ${ptw.ptw_id}`}
            >
              <CardContent className="p-5 space-y-3 text-zinc-700">
                <div className="text-xl font-mono text-zinc-500 bg-zinc-100 inline-block px-2 py-1 rounded select-none">
                    PTW #{ptw.ptw_id}
                </div> 
                <h3 className="text-lg font-semibold truncate">
                  {ptw.type_of_work_name || t("unknown_work_type")}
                </h3>
                <div className="flex items-center space-x-2 text-sm text-zinc-500">
                  <DocumentTextIcon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {ptw.project_name || t("no_project_provided")}
                  </span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-zinc-500">
                  <MapPinIcon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                  <span className="truncate">{ptw.location || t("no_location_provided")}</span>
                </div>
                <div className="flex items-center space-x-4 text-xs text-zinc-400 select-none">
                  <div className="flex items-center space-x-1">
                    <CalendarDaysIcon className="w-4 h-4" aria-hidden="true" />
                    <time dateTime={ptw.start_datetime}>
                      {ptw.start_datetime ? new Date(ptw.start_datetime).toLocaleString() : "-"}
                    </time>
                  </div>
                  <span aria-hidden="true" className="font-extrabold text-zinc-300">{t("arrow")}</span>
                  <div className="flex items-center space-x-1">
                    <CalendarDaysIcon className="w-4 h-4" aria-hidden="true" />
                    <time dateTime={ptw.end_datetime}>
                      {ptw.end_datetime ? new Date(ptw.end_datetime).toLocaleString() : "-"}
                    </time>
                  </div>
                </div>
                <div className="flex items-center space-x-2 text-sm text-zinc-500">
                  <UserIcon className="w-5 h-5" aria-hidden="true" />
                  <span>{t("issued_by")}: {ptw.issued_by_username || "Unknown"}</span>
                </div>
              </CardContent>

              <div className="px-5 pb-5 pt-0 flex justify-between items-center border-t border-zinc-300">
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold tracking-wide ${
                    ptw.status === "Approved"
                      ? "bg-amber-100 text-amber-800"
                      : ptw.status === "Draft"
                      ? "bg-yellow-100 text-yellow-800"
                      : ptw.status === "Closed"
                      ? "bg-red-100 text-red-800"
                      : "bg-zinc-100 text-zinc-600"
                  } select-none`}
                >
                  <DocumentTextIcon className="w-4 h-4 mr-1" />
                  {ptw.status === "Approved"
                    ? t("approved")
                    : ptw.status === "Draft"
                    ? t("draft")
                    : ptw.status === "Closed"
                    ? t("closed")
                    : ptw.status}
                </span>

                <Button
                  className="bg-black text-white p-4 mt-2 hover:text-black"
                  variant="secondary"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/safety/incident-report?ptw_id=${ptw.ptw_id}`);
                  }}
                  aria-label={`${t("report_incident")} ${ptw.ptw_id}`}
                >
                  {t("report_incident")}
                </Button>
              </div>
            </Card>
          ))
        ) : (
          <p className="text-center col-span-full py-6">No permits match filters.</p>
        )}
      </div>
    </section>
  );
}
