import React, { useState, useEffect } from "react";
import ProjectCard from "./ProjectCard";
import ProjectOverview from "./ProjectOverview";
import { 
  LayoutGrid, 
  List, 
  Edit3, 
  Check, 
  X, 
  Users, 
  Search, 
  Filter,
  RefreshCcw,
  Package
} from "lucide-react";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "../shadcn_components/select";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "../shadcn_components/table";
import { Badge } from "../shadcn_components/badge";
import { useTranslation } from "react-i18next";
import EditTeamsDialog from "./EditTeamsDialog";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ProjectsList({ projects = [], onSelectProject, onProjectUpdated }) {
  const { t } = useTranslation();
  const [editTeamsProject, setEditTeamsProject] = useState(null);
  const [overviewProjectId, setOverviewProjectId] = useState(null);
  const [viewMode, setViewMode] = useState(
    () => localStorage.getItem("projects.viewMode") || "card"
  );

  const [searchTerm, setSearchTerm] = useState(
    () => localStorage.getItem("projects.search") || ""
  );

  const [statusFilter, setStatusFilter] = useState(
    () => localStorage.getItem("projects.status") || "All"
  );

  const [activeFilter, setActiveFilter] = useState(
    () => localStorage.getItem("projects.active") || "all"
  );

  // Track which project row is in edit mode
  const [editingProjectId, setEditingProjectId] = useState(null);
  const [editingData, setEditingData] = useState({});
  const [saving, setSaving] = useState(false);

  const statusOptions = [
    { label: "Pending", value: "Pending" },
    { label: "Negotiations", value: "Negotiations" },
    { label: "Won", value: "Won" },
    { label: "Completed", value: "Completed" },
    { label: "Lost", value: "Lost" },
  ];

  // Sort by most recent first
  const sortedProjects = [...projects].sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );

  const filteredProjects = sortedProjects.filter((project) => {
    const matchesSearch = project.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "All" || project.status === statusFilter;
    const matchesActive =
      activeFilter === "all" ||
      (activeFilter === "active" && project.isActive) ||
      (activeFilter === "inactive" && !project.isActive);
    return matchesSearch && matchesStatus && matchesActive;
  });

  const overviewProject = projects.find((p) => p.id === overviewProjectId);

  const hasActiveFilters = searchTerm || statusFilter !== "All" || activeFilter !== "all";

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("All");
    setActiveFilter("all");

    localStorage.removeItem("projects.search");
    localStorage.removeItem("projects.status");
    localStorage.removeItem("projects.active");
  };


  const handleEditClick = (project) => {
    setEditingProjectId(project.id);
    setEditingData({ ...project });
  };

  const handleCancelEdit = () => {
    setEditingProjectId(null);
    setEditingData({});
  };

  const handleSaveEdit = async (id) => {
    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/update_project.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(editingData),
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setEditingProjectId(null);
      setEditingData({});
      onProjectUpdated?.();
    } catch (err) {
      toast.error("Update failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const getStatusVariant = (status) => {
    switch (status?.toLowerCase()) {
      case "completed":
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

  // Persist filters & view mode
  useEffect(() => {
    localStorage.setItem("projects.viewMode", viewMode);
  }, [viewMode]);

  useEffect(() => {
    localStorage.setItem("projects.search", searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    localStorage.setItem("projects.status", statusFilter);
  }, [statusFilter]);

  useEffect(() => {
    localStorage.setItem("projects.active", activeFilter);
  }, [activeFilter]);

  return (
    <div className="space-y-6 p-6">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={viewMode === "card" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("card")}
            className="gap-2"
          >
            <LayoutGrid className="w-4 h-4" />
            <span className="hidden sm:inline">Cards</span>
          </Button>
          <Button
            variant={viewMode === "list" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("list")}
            className="gap-2"
          >
            <List className="w-4 h-4" />
            <span className="hidden sm:inline">List</span>
          </Button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-muted-foreground" />
            <span className="font-medium">{t("filter_projects")}</span>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-2">
              <X size={14} />
              Clear All
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Search */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={t("search_by_name")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          {/* Status Filter */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">{t("status_label") || "Status"}</label>
            <Select onValueChange={(val) => setStatusFilter(val)} value={statusFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="All">{t("all_label")}</SelectItem>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Active Filter */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Active Status</label>
            <Select onValueChange={(val) => setActiveFilter(val)} value={activeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="Active status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("all_label")}</SelectItem>
                <SelectItem value="active">{t("active_label")}</SelectItem>
                <SelectItem value="inactive">{t("inactive_label")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasActiveFilters && (
          <div className="text-sm text-muted-foreground">
            Showing {filteredProjects.length} of {projects.length} projects
          </div>
        )}
      </div>

      {/* EMPTY STATE */}
      {filteredProjects.length === 0 && (
        <div className="border rounded-lg p-12">
          <div className="flex flex-col items-center gap-3">
            <Package className="w-12 h-12 text-muted-foreground" />
            <div className="text-center">
              <p className="text-sm font-medium">No projects found</p>
              <p className="text-xs text-muted-foreground mt-1">
                {hasActiveFilters ? "Try adjusting your filters" : "Create a new project to get started"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* CARD VIEW */}
      {viewMode === "card" && filteredProjects.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onSelect={onSelectProject}
              onShowOverview={setOverviewProjectId}
              onTeamsUpdated={onProjectUpdated}
              onProjectUpdated={onProjectUpdated}
            />
          ))}
        </div>
      )}

      {/* LIST VIEW */}
      {viewMode === "list" && filteredProjects.length > 0 && (
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[200px]">{t("name_label")}</TableHead>
                  <TableHead className="w-[140px]">{t("status_label")}</TableHead>
                  <TableHead className="w-[100px]">{t("active_label")}</TableHead>
                  <TableHead className="w-[120px]">{t("start_label")}</TableHead>
                  <TableHead className="w-[120px]">{t("end_label")}</TableHead>
                  <TableHead className="w-[200px] text-right">{t("actions_label")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProjects.map((project) => {
                  const isEditing = editingProjectId === project.id;

                  const onRowClick = () => {
                    if (!isEditing) onSelectProject?.(project);
                  };

                  return (
                    <TableRow
                      key={project.id}
                      className={`${!isEditing ? "cursor-pointer hover:bg-muted/50" : ""}`}
                      onClick={onRowClick}
                    >
                      <TableCell className="font-medium">
                        {isEditing ? (
                          <Input
                            value={editingData.name}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setEditingData({ ...editingData, name: e.target.value })}
                          />
                        ) : (
                          <span className="line-clamp-2">{project.name}</span>
                        )}
                      </TableCell>

                      <TableCell>
                        {isEditing ? (
                          <Select
                            value={editingData.status}
                            onValueChange={(val) => setEditingData({ ...editingData, status: val })}
                          >
                            <SelectTrigger onClick={(e) => e.stopPropagation()}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent onClick={(e) => e.stopPropagation()}>
                              {statusOptions.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <Badge variant={getStatusVariant(project.status)}>
                            {project.status || "—"}
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell>
                        {isEditing ? (
                          <Select
                            value={editingData.isActive ? "1" : "0"}
                            onValueChange={(val) =>
                              setEditingData({ ...editingData, isActive: val === "1" })
                            }
                          >
                            <SelectTrigger onClick={(e) => e.stopPropagation()}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent onClick={(e) => e.stopPropagation()}>
                              <SelectItem value="1">{t("active_label")}</SelectItem>
                              <SelectItem value="0">{t("inactive_label")}</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : project.isActive ? (
                          <Badge variant="outline">Yes</Badge>
                        ) : (
                          <span className="text-muted-foreground">No</span>
                        )}
                      </TableCell>

                      <TableCell>
                        {isEditing ? (
                          <Input
                            type="date"
                            value={editingData.start_date || ""}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setEditingData({ ...editingData, start_date: e.target.value })}
                          />
                        ) : (
                          <span className="text-muted-foreground tabular-nums">
                            {project.start_date || "—"}
                          </span>
                        )}
                      </TableCell>

                      <TableCell>
                        {isEditing ? (
                          <Input
                            type="date"
                            value={editingData.end_date || ""}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setEditingData({ ...editingData, end_date: e.target.value })}
                          />
                        ) : (
                          <span className="text-muted-foreground tabular-nums">
                            {project.end_date || "—"}
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="text-right">
                        {isEditing ? (
                          <div className="flex gap-2 justify-end">
                            <Button
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSaveEdit(project.id);
                              }}
                              disabled={saving}
                              className="gap-2"
                            >
                              {saving ? (
                                <RefreshCcw className="w-4 h-4 animate-spin" />
                              ) : (
                                <Check className="w-4 h-4" />
                              )}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCancelEdit();
                              }}
                              disabled={saving}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex gap-2 justify-end">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditClick(project);
                              }}
                              title="Edit"
                            >
                              <Edit3 className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOverviewProjectId(project.id);
                              }}
                              title="Overview"
                            >
                              Overview
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditTeamsProject(project);
                              }}
                              className="gap-1"
                              title="Manage Teams"
                            >
                              <Users className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* Overview Modal */}
      {overviewProject && (
        <ProjectOverview
          project={overviewProject}
          onClose={() => setOverviewProjectId(null)}
          onProjectUpdated={onProjectUpdated}
        />
      )}

      {/* Edit Teams Dialog */}
      {editTeamsProject && (
        <EditTeamsDialog
          project={editTeamsProject}
          open={!!editTeamsProject}
          onOpenChange={(open) => {
            if (!open) setEditTeamsProject(null);
          }}
          onTeamsUpdated={onProjectUpdated}
        />
      )}
    </div>
  );
}