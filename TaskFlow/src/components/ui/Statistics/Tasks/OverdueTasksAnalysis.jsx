// OverdueTasksAnalysis.jsx
import { useState, useEffect } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/shadcn_components/card";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { Badge } from "@/components/ui/shadcn_components/badge";
import {
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  User,
  X,
  Flame,
  Clock,
  AlertCircle,
} from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function OverdueTasksAnalysis() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [teamUsers, setTeamUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedSeverity, setSelectedSeverity] = useState("all");

  useEffect(() => {
    fetchTeams();
  }, []);

  useEffect(() => {
    if (selectedTeam) {
      fetchTeamUsers(selectedTeam);
      setSelectedUser(null);
    } else {
      setTeamUsers([]);
      setSelectedUser(null);
    }
  }, [selectedTeam]);

  useEffect(() => {
    fetchOverdueData();
  }, [selectedTeam, selectedUser, selectedSeverity]);

  const fetchTeams = async () => {
    try {
      const response = await fetch(`${BASE_URL}/get_teams.php`);
      const result = await response.json();
      setTeams(Array.isArray(result) ? result : []);
    } catch (err) {
      console.error(err);
      setTeams([]);
    }
  };

  const fetchTeamUsers = async (teamId) => {
    try {
      const response = await fetch(
        `${BASE_URL}/get_users_per_team.php?team_id=${teamId}`
      );
      const result = await response.json();
      if (result.success) setTeamUsers(result.user_teams || []);
    } catch (err) {
      console.error(err);
      setTeamUsers([]);
    }
  };

  const fetchOverdueData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ severity: selectedSeverity });
      if (selectedUser) params.append("user_id", selectedUser);
      else if (selectedTeam) params.append("team_id", selectedTeam);

      const response = await fetch(
        `${BASE_URL}/statistics/tasks/getOverdueTasks.php?${params.toString()}`
      );
      const result = await response.json();
      if (result.success) setData(result.data);
    } catch (err) {
      console.error(err);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const getSeverityConfig = (severity) => {
    const configs = {
      critical: {
        label: "Critical",
        icon: Flame,
        color: "text-red-700",
        bgColor: "bg-red-50",
        borderColor: "border-red-200",
        badge: "border-red-200 text-red-700 bg-red-50",
        desc: "30+ days",
      },
      high: {
        label: "High",
        icon: AlertTriangle,
        color: "text-orange-700",
        bgColor: "bg-orange-50",
        borderColor: "border-orange-200",
        badge: "border-orange-200 text-orange-700 bg-orange-50",
        desc: "7–29 days",
      },
      medium: {
        label: "Medium",
        icon: Clock,
        color: "text-amber-700",
        bgColor: "bg-amber-50",
        borderColor: "border-amber-200",
        badge: "border-amber-200 text-amber-700 bg-amber-50",
        desc: "1–6 days",
      },
    };
    return configs[severity] || configs.medium;
  };

  const getTrendIcon = () => {
    switch (data?.summary?.trendDirection) {
      case "worsening":
        return <TrendingUp className="w-3.5 h-3.5 text-rose-600" />;
      case "improving":
        return <TrendingDown className="w-3.5 h-3.5 text-emerald-600" />;
      default:
        return <Minus className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  const getTrendText = () => {
    switch (data?.summary?.trendDirection) {
      case "worsening":
        return "Worsening";
      case "improving":
        return "Improving";
      default:
        return "Stable";
    }
  };

  const handleResetFilters = () => {
    setSelectedTeam(null);
    setSelectedUser(null);
    setSelectedSeverity("all");
  };

  if (loading || !data) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">
              Analyzing overdue tasks...
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const hasActiveFilters = selectedTeam || selectedUser || selectedSeverity !== "all";
  const totalOverdue = data.summary.totalOverdue;
  const isHealthy = totalOverdue === 0;

  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      {/* ================= HEADER ================= */}
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className={`p-2 rounded-lg ${isHealthy ? "bg-emerald-50" : "bg-red-50"}`}>
              <AlertTriangle className={`w-4 h-4 ${isHealthy ? "text-emerald-600" : "text-red-600"}`} />
            </div>
            Overdue Tasks Analysis
          </CardTitle>

          <Badge variant="outline" className="flex items-center gap-1 text-xs">
            {getTrendIcon()}
            {getTrendText()}
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground mt-1 ml-10">
          Tasks past due date
        </p>
      </CardHeader>

      <Separator />

      {/* ================= FILTERS ================= */}
      <CardContent className="pt-4 space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <select
            value={selectedSeverity}
            onChange={(e) => setSelectedSeverity(e.target.value)}
            className="input"
          >
            <option value="all">All Severity Levels</option>
            <option value="critical">Critical (30+ days)</option>
            <option value="high">High (7–29 days)</option>
            <option value="medium">Medium (1–6 days)</option>
          </select>

          <select
            value={selectedTeam || ""}
            onChange={(e) => setSelectedTeam(e.target.value ? parseInt(e.target.value) : null)}
            className="input"
          >
            <option value="">All Teams</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <select
            value={selectedUser || ""}
            onChange={(e) => setSelectedUser(e.target.value ? parseInt(e.target.value) : null)}
            disabled={selectedTeam && teamUsers.length === 0}
            className="input"
          >
            <option value="">{selectedTeam ? "Team Members" : "All Users"}</option>
            {selectedTeam &&
              teamUsers.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.username} {u.is_leader ? "⭐" : ""}
                </option>
              ))}
          </select>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between pt-2 border-t">
            <div className="flex flex-wrap gap-2">
              {selectedSeverity !== "all" && (
                <Badge variant="outline" className="text-xs flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  {selectedSeverity}
                </Badge>
              )}

              {selectedUser && (
                <Badge variant="outline" className="text-xs flex items-center gap-1">
                  <User className="w-3.5 h-3.5" />
                  {teamUsers.find((u) => u.user_id === selectedUser)?.username}
                </Badge>
              )}

              {selectedTeam && !selectedUser && (
                <Badge variant="outline" className="text-xs flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {teams.find((t) => t.id === selectedTeam)?.name}
                </Badge>
              )}
            </div>

            <button
              onClick={handleResetFilters}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" />
              Clear filters
            </button>
          </div>
        )}
      </CardContent>

      <Separator />

      {/* ================= SUMMARY ================= */}
      <div className="grid grid-cols-2 md:grid-cols-4 divide-x bg-muted/30 border-b">
        <SummaryStat
          label="Total Overdue"
          value={totalOverdue}
          valueClassName={isHealthy ? "text-emerald-600" : "text-red-600"}
        />
        <SummaryStat label="Avg Days Late" value={data.summary.avgDaysOverdue} />
        <SummaryStat label="Max Overdue" value={`${data.summary.maxDaysOverdue}d`} />
        <SummaryStat
          label="Health Status"
          value={isHealthy ? "Good" : "Action Needed"}
          small
          valueClassName={isHealthy ? "text-emerald-600" : "text-red-600"}
        />
      </div>

      {/* ================= SEVERITY BREAKDOWN ================= */}
      <CardContent className="pt-6">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold">Severity Breakdown</p>
          <p className="text-xs text-muted-foreground">Overdue distribution</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {["critical", "high", "medium"].map((severity) => {
            const config = getSeverityConfig(severity);
            const Icon = config.icon;
            const count = data.summary.severityCounts?.[severity] || 0;

            return (
              <div
                key={severity}
                className={`p-4 rounded-lg border ${config.borderColor} ${config.bgColor} hover:shadow-sm transition-shadow`}
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">{config.label}</p>
                    <p className="text-xs text-muted-foreground">{config.desc}</p>
                  </div>

                  <div className="text-right">
                    <Icon className={`w-4 h-4 ${config.color} ml-auto`} />
                    <p className="text-2xl font-bold text-foreground mt-2">{count}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>

      {/* ================= TOP OVERDUE ================= */}
      <CardContent className="pt-2">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* By User */}
          <div>
            <p className="text-sm font-semibold mb-3">Top Users</p>
            <div className="space-y-2">
              {data.overdueByUser.length === 0 ? (
                <p className="text-sm text-muted-foreground">No data</p>
              ) : (
                data.overdueByUser.slice(0, 3).map((user, idx) => (
                  <div
                    key={user.user_id}
                    className="flex items-center justify-between p-3 rounded-lg border bg-muted/30"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-semibold text-muted-foreground">
                        #{idx + 1}
                      </div>
                      <p className="text-sm font-semibold text-foreground truncate">
                        {user.username}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-red-600">
                      {user.overdue_count}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* By Project */}
          <div>
            <p className="text-sm font-semibold mb-3">Top Projects</p>
            <div className="space-y-2">
              {data.overdueByProject.length === 0 ? (
                <p className="text-sm text-muted-foreground">No data</p>
              ) : (
                data.overdueByProject.slice(0, 3).map((project, idx) => (
                  <div
                    key={project.project_id}
                    className="flex items-center justify-between p-3 rounded-lg border bg-muted/30"
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center text-xs font-semibold text-muted-foreground">
                        #{idx + 1}
                      </div>
                      <p className="text-sm font-semibold text-foreground truncate">
                        {project.project_name}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-red-600">
                      {project.overdue_count}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function SummaryStat({ label, value, small, valueClassName = "" }) {
  return (
    <div className="py-3 text-center px-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={[
          small ? "text-sm font-semibold" : "text-lg font-bold",
          valueClassName,
        ].join(" ")}
      >
        {value}
      </p>
    </div>
  );
}
