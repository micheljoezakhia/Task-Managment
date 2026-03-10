import React, { useState, useEffect, useContext, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import PageHero from "@/components/ui/Home/PageHero";
import { Button } from "@/components/ui/shadcn_components/button";
import QuickTaskForm from "@/components/ui/Projects/QuickAddTask";
import UnifiedTasksDashboard from "@/components/ui/DailyLogs/UnifiedTasksDashboard";
import { Filter, X, ArrowLeft } from "lucide-react";
import { AuthContext } from "@/hooks/AuthContext";
import { Label } from "@/components/ui/shadcn_components/label";
import { Switch } from "@/components/ui/shadcn_components/switch";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/shadcn_components/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const DailyLogs = () => {
  const location = useLocation();
  const { t } = useTranslation();
  const { isAdmin, teamIds, userId } = useContext(AuthContext);

  /* ================= FILTER STATE ================= */
  const [showOnlyMyTasks, setShowOnlyMyTasks] = useState(true);
  const [filterProjectId, setFilterProjectId] = useState("");
  const [filterTeamId, setFilterTeamId] = useState("");
  const [filterUserId, setFilterUserId] = useState("");
  const [filterDueDate, setFilterDueDate] = useState("");
  const [filterStatus, setFilterStatus] = useState(["Not Started", "In Progress"]);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const statusDropdownRef = useRef(null);
  
  // Key to force dashboard refresh
  const [refreshKey, setRefreshKey] = useState(0);
  
  // ⭐ OPTIMIZED: Loading state managed by child
  const [isTogglingTasks, setIsTogglingTasks] = useState(false);

  // Initial project and auto-expand from navigation state
  const [initialProjectId, setInitialProjectId] = useState(null);
  const [autoExpandForm, setAutoExpandForm] = useState(false);

  /* ================= DROPDOWN STATE ================= */
  const [projectOpen, setProjectOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);

  /* ================= DATA ================= */
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);

  const statusOptions = [
    { label: t("pending"), value: "Not Started" },
    { label: t("in_progress"), value: "In Progress" },
    { label: t("completed"), value: "Completed" },
  ];

  /* ================= HANDLE LOCATION STATE ================= */
  useEffect(() => {
    if (location.state?.projectId) {
      const projectId = Number(location.state.projectId);
      setInitialProjectId(projectId);
      setFilterProjectId(String(projectId));
      
      if (location.state?.autoExpand) {
        setAutoExpandForm(true);
      }
      
      // Clear location state after reading it
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  /* ================= STATUS CLICK OUTSIDE ================= */
  useEffect(() => {
    const handler = (e) => {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(e.target)) {
        setStatusDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  /* ================= FETCH PROJECTS ================= */
  useEffect(() => {
    fetch(`${BASE_URL}/get_projects.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamIds, isAdmin }),
    })
      .then((r) => r.json())
      .then((d) => setProjects(d.projects || []))
      .catch(() => setProjects([]));
  }, [isAdmin, teamIds]);

  /* ================= FETCH TEAMS ================= */
  useEffect(() => {
    if (!userId) return;
    fetch(`${BASE_URL}/get_teams_for_user.php?user_id=${userId}`)
      .then((r) => r.json())
      .then((d) => setTeams(d.teams || []))
      .catch(() => setTeams([]));
  }, [userId]);

  /* ================= FETCH USERS (TEAM-AWARE) ================= */
  useEffect(() => {
    if (filterTeamId) {
      fetch(`${BASE_URL}/get_users_per_team.php?team_id=${filterTeamId}`)
        .then((r) => r.json())
        .then((d) => setUsers(d.success ? d.user_teams || [] : []))
        .catch(() => setUsers([]));
    } else {
      fetch(`${BASE_URL}/get_users.php`)
        .then((r) => r.json())
        .then((d) => setUsers(d.users || []))
        .catch(() => setUsers([]));
    }
  }, [filterTeamId]);

  /* ================= DERIVED ================= */
  const selectedProject = projects.find(p => String(p.id) === String(filterProjectId));
  const selectedTeam = teams.find(t => String(t.id) === String(filterTeamId));
  const selectedUser = users.find(u =>
    String(u.id || u.user_id) === String(filterUserId)
  );

  const hasActiveFilters =
    filterProjectId || filterTeamId || filterUserId || filterDueDate || filterStatus.length > 0;

  const activeFilterCount =
    [filterProjectId, filterTeamId, filterUserId, filterDueDate]
      .filter(Boolean).length + filterStatus.length;

  const resetFilters = () => {
    setFilterProjectId("");
    setFilterTeamId("");
    setFilterUserId("");
    setFilterDueDate("");
    setFilterStatus([]);
  };

  // Callback to trigger refresh when task is created
  const handleTaskCreated = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleToggleMyTasks = (checked) => {
    console.time('Toggle Response');
    setShowOnlyMyTasks(checked);
    
    requestAnimationFrame(() => {
      console.timeEnd('Toggle Response');
    });
  };

  /* ================= JSX ================= */
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="space-y-6 lg:space-y-8">
          {/* Back Button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => window.history.back()}
            className="mb-4 sm:mb-6 hover:bg-gray-100"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home Page
          </Button>

          {/* Page Hero */}
          <PageHero title={t("daily_logs_title")} description={t("daily_logs_description")} />

          {/* Add Task Section */}
          <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
            <QuickTaskForm 
              onTaskCreated={handleTaskCreated} 
              initialProjectId={initialProjectId}
              autoExpand={autoExpandForm}
            />
          </div>

          {/* Filters Section */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-gray-600" />
                <h3 className="text-base font-semibold text-gray-900">Filters & View Options</h3>
                {activeFilterCount > 0 && (
                  <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-medium">
                    {activeFilterCount} active
                  </span>
                )}
              </div>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={resetFilters} className="gap-2">
                  <X size={14} />
                  Clear All
                </Button>
              )}
            </div>

            {/* My Tasks Toggle */}
            <div className="flex items-center gap-4 p-4 rounded-lg border border-gray-200 bg-gray-50">
              <Label className="text-sm font-medium text-gray-700 select-none">
                Show my Tasks Only
              </Label>
              <div className="flex items-center gap-3 ml-auto">
                <Switch 
                  checked={showOnlyMyTasks} 
                  onCheckedChange={handleToggleMyTasks}
                  disabled={isTogglingTasks}
                />
                {isTogglingTasks && (
                  <div className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-300 border-t-blue-600"></div>
                    <span className="text-xs text-gray-600 font-medium">Loading...</span>
                  </div>
                )}
              </div>
            </div>

            {/* Filter Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* PROJECT */}
              <EntityDropdown
                label={t("project")}
                open={projectOpen}
                setOpen={setProjectOpen}
                value={selectedProject?.name}
                placeholder={t("select_project")}
                items={projects}
                onSelect={(id) => setFilterProjectId(id)}
                clear={() => setFilterProjectId("")}
              />

              {/* TEAM */}
              <EntityDropdown
                label="Team"
                open={teamOpen}
                setOpen={setTeamOpen}
                value={selectedTeam?.name}
                placeholder="All Teams"
                items={teams}
                onSelect={(id) => setFilterTeamId(id)}
                clear={() => setFilterTeamId("")}
              />

              {/* USER */}
              <EntityDropdown
                label={t("user")}
                open={userOpen}
                setOpen={setUserOpen}
                value={selectedUser?.username}
                placeholder='Select User'
                items={users.map(u => ({
                  id: u.id || u.user_id,
                  name: u.username
                }))}
                onSelect={(id) => setFilterUserId(id)}
                clear={() => setFilterUserId("")}
              />

              {/* STATUS */}
              <div className="relative flex flex-col" ref={statusDropdownRef}>
                <Label className="text-sm font-medium text-gray-700 mb-2">{t("status")}</Label>
                <div
                  className="border border-gray-300 rounded-md p-2 cursor-pointer flex justify-between bg-white hover:bg-gray-50 transition-colors"
                  onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
                >
                  <span className="text-sm">
                    {filterStatus.length
                      ? filterStatus.map(
                          s => statusOptions.find(o => o.value === s)?.label
                        ).join(", ")
                      : t("select_status")}
                  </span>
                  <span className="text-gray-500">▾</span>
                </div>

                {statusDropdownOpen && (
                  <div className="absolute z-10 top-full mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg">
                    {statusOptions.map(opt => (
                      <label key={opt.value} className="flex gap-2 p-3 hover:bg-gray-50 cursor-pointer text-sm">
                        <input
                          type="checkbox"
                          checked={filterStatus.includes(opt.value)}
                          onChange={() =>
                            setFilterStatus(prev =>
                              prev.includes(opt.value)
                                ? prev.filter(v => v !== opt.value)
                                : [...prev, opt.value]
                            )
                          }
                          className="rounded border-gray-300"
                        />
                        <span className="text-gray-700">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* DUE DATE */}
              <div className="flex flex-col">
                <Label className="text-sm font-medium text-gray-700 mb-2">{t("due_date")}</Label>
                <input
                  type="date"
                  value={filterDueDate}
                  onChange={(e) => setFilterDueDate(e.target.value)}
                  className="border border-gray-300 rounded-md p-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            {hasActiveFilters && (
              <div className="text-sm text-gray-600 pt-2 border-t border-gray-200">
                Showing filtered tasks
              </div>
            )}
          </div>

          {/* DASHBOARD */}
          <UnifiedTasksDashboard
            key={refreshKey}
            filterProjectId={filterProjectId}
            filterTeamId={filterTeamId}
            filterUserId={filterUserId}
            filterDueDate={filterDueDate}
            filterStatus={filterStatus}
            showOnlyMyTasks={showOnlyMyTasks}
            onLoadingChange={setIsTogglingTasks}
          />
        </div>
      </div>
    </div>
  );
};

export default DailyLogs;

/* ================= REUSABLE DROPDOWN ================= */
function EntityDropdown({ label, open, setOpen, value, placeholder, items, onSelect, clear }) {
  return (
    <div className="flex flex-col">
      <Label className="text-sm font-medium text-gray-700 mb-2">{label}</Label>
      <div className="flex gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="flex-1 justify-between border-gray-300 hover:bg-gray-50">
              <span className="text-sm">{value || placeholder}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent className="p-0 w-[260px]">
            <Command>
              <CommandInput placeholder="Search..." />
              <CommandList>
                <CommandEmpty>No results</CommandEmpty>
                <CommandGroup>
                  {items.map(i => (
                    <CommandItem
                      key={i.id}
                      value={i.name}
                      onSelect={() => {
                        onSelect(String(i.id));
                        setOpen(false);
                      }}
                    >
                      {i.name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {value && (
          <Button variant="ghost" size="icon" onClick={clear} className="hover:bg-gray-100">
            <X size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}