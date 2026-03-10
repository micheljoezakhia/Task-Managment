import React, { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/shadcn_components/card";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Info, Users, Pencil, MapPin, Calendar, User } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import { useTranslation } from "react-i18next";
import EditTeamsDialog from "./EditTeamsDialog";
import EditProjectModal from "./EditProjectModal";
import { useAuth } from "@/hooks/useAuth";

export default function ProjectCard({ project, onSelect, onShowOverview, onTeamsUpdated, onProjectUpdated }) {
  const { t } = useTranslation();
  const [showEditTeamsDialog, setShowEditTeamsDialog] = useState(false);
  const [showEditProjectModal, setShowEditProjectModal] = useState(false);
  const { userId, isAdmin } = useAuth();

  const handleClick = () => onSelect(project);

  const handleInfoClick = (e) => {
    e.stopPropagation();
    onShowOverview(project.id);
  };

  const handleEditTeamsClick = (e) => {
    e.stopPropagation();
    setShowEditTeamsDialog(true);
  };

  const handleEditProjectClick = (e) => {
    e.stopPropagation();
    setShowEditProjectModal(true);
  };
  const isActiveBool =
    project.isActive === 1 ||
    project.isActive === "1" ||
    project.isActive === true;

  const getStatusVariant = (status) => {
    switch (status?.toLowerCase()) {
      case "completed":
        return "default";
      case "won":
        return "default";
      case "pending":
        return "secondary";
      case "negotiations":
        return "outline";
      case "lost":
        return "destructive";
      default:
        return "secondary";
    }
  };

  return (
    <>
      <Card
        onClick={handleClick}
        className="group cursor-pointer hover:shadow-lg transition-all duration-200 border hover:border-primary/50 h-full flex flex-col bg-accent/30 hover:bg-accent/50"
      >
        {/* Header with Actions */}
        <CardHeader className="pb-4">
          <div className="flex items-start justify-between gap-3">
            <CardTitle className="text-xl font-bold group-hover:text-primary transition-colors leading-tight">
              {project.name}
            </CardTitle>
            <div className="flex gap-1 flex-shrink-0">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 hover:bg-background"
                onClick={handleInfoClick}
                aria-label="Project Overview"
              >
                <Info size={18} />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 hover:bg-background"
                onClick={handleEditProjectClick}
                aria-label="Edit Project"
              >
                <Pencil size={18} />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col gap-4 pt-0">
          {/* Project Details */}
          <div className="space-y-3">
            {project.customer_name && (
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-100 text-blue-600">
                  <User className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground mb-0.5">Customer</p>
                  <p className="text-sm font-medium truncate">{project.customer_name}</p>
                </div>
              </div>
            )}

            {project.location && (
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-green-100 text-green-600">
                  <MapPin className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground mb-0.5">Location</p>
                  <p className="text-sm font-medium truncate">{project.location}</p>
                </div>
              </div>
            )}

            {(project.start_date || project.end_date) && (
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-100 text-amber-600">
                  <Calendar className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground mb-0.5">Timeline</p>
                  <p className="text-sm font-medium">
                    {project.start_date || "—"} → {project.end_date || "—"}
                  </p>
                </div>
              </div>
            )}

            {/* Status & Active Badges */}
            <div className="flex items-center gap-2 pt-2">
              <Badge variant={getStatusVariant(project.status)} className="font-medium">
                {project.status || "N/A"}
              </Badge>
             <Badge
                variant="outline"
                className={`text-xs font-medium ${
                  isActiveBool
                    ? "border-green-500 text-green-700"
                    : "border-red-500 text-red-700"
                }`}
              >
                {isActiveBool ? "Active" : "Inactive"}
              </Badge>

            </div>
              {isAdmin && project.created_by_name && (
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-100 text-purple-600">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground mb-0.5">
                      Created by
                    </p>
                    <p className="text-sm font-medium truncate">
                      {project.created_by_name}
                    </p>
                  </div>
                </div>
              )}

            {/* Google Maps Link */}
            {project.Latitude && project.Longitude && (
              <a
                href={`https://www.google.com/maps?q=${project.Latitude},${project.Longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-primary hover:underline inline-flex items-center gap-1.5 font-medium"
                onClick={(e) => e.stopPropagation()}
              >
                <MapPin className="w-3.5 h-3.5" />
                {t("view_on_google_maps")}
              </a>
            )}
          </div>

          {/* Progress Bar */}
          {project.project_progress !== undefined && (
            <div className="space-y-2 pt-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium text-muted-foreground">{t("progress")}</span>
                <span className="font-bold text-primary">{project.project_progress}%</span>
              </div>
              <div className="w-full bg-secondary rounded-full h-2.5 overflow-hidden">
                <div
                  className="h-2.5 rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${project.project_progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Manage Teams Button */}
          <div className="mt-auto pt-3 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={handleEditTeamsClick}
              className="w-full gap-2 font-medium hover:bg-background"
            >
              <Users size={16} />
              Manage Teams
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Edit Teams Dialog */}
      <EditTeamsDialog
        project={project}
        open={showEditTeamsDialog}
        assignedTeamIds={project.teams?.map(team => team.id) || []}
        onOpenChange={setShowEditTeamsDialog}
        onTeamsUpdated={onTeamsUpdated}
      />

      {/* Edit Project Modal */}
      {showEditProjectModal && (
        <EditProjectModal
          project={project}
          onClose={() => setShowEditProjectModal(false)}
          onSaved={onProjectUpdated}
        />
      )}
    </>
  );
}