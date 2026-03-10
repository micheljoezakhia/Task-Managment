import React from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, User, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { useTranslation } from "react-i18next";

export default function IncidentCard({ incident }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const getSeverityColor = (severity) => {
    const colors = {
      high: "bg-red-100 text-red-700",
      medium: "bg-amber-100 text-amber-700",
      low: "bg-yellow-100 text-yellow-700",
    };
    return colors[severity?.toLowerCase()] || "bg-gray-100 text-gray-700";
  };

  const getStatusColor = (status) => {
    const colors = {
      submitted: "bg-blue-100 text-blue-700",
      investigating: "bg-purple-100 text-purple-700",
      resolved: "bg-green-100 text-green-700",
      closed: "bg-gray-100 text-gray-700",
    };
    return colors[status?.toLowerCase()] || "bg-gray-100 text-gray-700";
  };

  return (
    <Card 
      onClick={() =>
        navigate(
          incident.status === "Submitted"
            ? `/safety/incident/${incident.incident_id}`
            : `/safety/incident/${incident.incident_id}/details`
        )
      }
      className="cursor-pointer hover:shadow-md hover:border-gray-300 transition-all duration-200 border border-gray-200"
    >
      <CardContent className="p-4">
        {/* Header - Compact */}
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-gray-900">
            Incident #{incident.incident_id}
          </span>
          <Badge className={`${getSeverityColor(incident.severity)} text-xs px-2 py-0`}>
            {incident.severity}
          </Badge>
        </div>

        {/* Info - Minimal */}
        <div className="space-y-2 mb-3">
          <div className="flex items-center gap-2 text-xs text-gray-600">
            <User className="w-3 h-3 text-gray-400" />
            <span className="truncate">{incident.reported_by_username}</span>
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-600">
            <Calendar className="w-3 h-3 text-gray-400" />
            <span>{incident.report_date}</span>
          </div>

          {incident.project_name && (
            <div className="flex items-center gap-2 text-xs text-gray-600">
              <AlertCircle className="w-3 h-3 text-gray-400" />
              <span className="truncate">{incident.project_name}</span>
            </div>
          )}
        </div>

        {/* Status Badge */}
        <Badge className={`${getStatusColor(incident.status)} text-xs w-full justify-center`}>
          {incident.status === "Submitted" ? t("investigate") : incident.status}
        </Badge>
      </CardContent>
    </Card>
  );
}