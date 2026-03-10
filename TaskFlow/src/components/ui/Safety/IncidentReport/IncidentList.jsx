import React, { useState, useEffect, useMemo } from "react";
import IncidentCard from "./IncidentCard";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";
import { Filter, X, AlertCircle, Search, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Label } from "@/components/ui/shadcn_components/label";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function IncidentsList({ ptwId, projectId }) {
  const { t } = useTranslation();
  const { authHeaders } = useAuth();
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isExpanded, setIsExpanded] = useState(false); // Collapsible section

  // Filter states
  const [reportedByFilter, setReportedByFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");

  useEffect(() => {
    setLoading(true);
    let url = `${BASE_URL}/get_incidents.php`;
    const params = [];
    if (ptwId) params.push(`ptw_id=${ptwId}`);
    if (projectId) params.push(`project_id=${projectId}`);
    if (params.length) url += `?${params.join("&")}`;

    fetch(url, { headers: { ...authHeaders } })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setIncidents(data.incidents);
          setError(null);
        } else {
          setError(data.error || "Failed to load incidents");
        }
        setLoading(false);
      })
      .catch(() => {
        setError("Network error loading incidents");
        setLoading(false);
      });
  }, [ptwId, projectId, authHeaders]);

  // Apply filters
  const filteredIncidents = useMemo(() => {
    return incidents.filter((incident) => {
      const matchReportedBy = reportedByFilter
        ? incident.reported_by_username
            ?.toLowerCase()
            .includes(reportedByFilter.toLowerCase())
        : true;

      const matchProject = projectFilter
        ? incident.project_name
            ?.toLowerCase()
            .includes(projectFilter.toLowerCase())
        : true;

      return matchReportedBy && matchProject;
    });
  }, [incidents, reportedByFilter, projectFilter]);

  const hasActiveFilters = reportedByFilter || projectFilter;

  const clearFilters = () => {
    setReportedByFilter("");
    setProjectFilter("");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-6">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-solid border-blue-600 border-r-transparent mr-2"></div>
        <p className="text-sm text-gray-600">{t("loading_incidents")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-6">
        <AlertCircle className="h-5 w-5 text-red-500 mr-2" />
        <p className="text-sm text-red-600">{error}</p>
      </div>
    );
  }

  if (!incidents.length) {
    return (
      <div className="flex items-center justify-center py-6">
        <p className="text-sm text-gray-500">No incidents found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Collapsible Header */}
      <div 
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-3 rounded-lg transition-colors"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-orange-600" />
          <h3 className="text-base font-semibold text-gray-900">{t("incidents_title")}</h3>
          <span className="text-xs bg-orange-100 text-orange-800 px-2 py-0.5 rounded-full font-medium">
            {filteredIncidents.length}
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-5 h-5 text-gray-500" />
        ) : (
          <ChevronDown className="w-5 h-5 text-gray-500" />
        )}
      </div>

      {/* Collapsible Content */}
      {isExpanded && (
        <div className="space-y-4 pl-2">
          {/* Compact Filters */}
          <div className="flex gap-3">
            <div className="flex-1">
              <Input
                type="text"
                placeholder="Filter by reporter..."
                value={reportedByFilter}
                onChange={(e) => setReportedByFilter(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div className="flex-1">
              <Input
                type="text"
                placeholder="Filter by project..."
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9">
                <X size={14} />
              </Button>
            )}
          </div>

          {/* Compact Incidents Grid */}
          {filteredIncidents.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredIncidents.map((incident) => (
                <IncidentCard key={incident.incident_id} incident={incident} />
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <p className="text-sm text-gray-500">No incidents match filters.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}