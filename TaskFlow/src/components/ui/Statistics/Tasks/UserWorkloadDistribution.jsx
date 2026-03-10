// UserWorkloadDistribution.jsx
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
  Users,
  User,
  BarChart2,
  AlertCircle,
  CheckCircle,
  Clock,
  X,
  Hash,
} from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function UserWorkloadDistribution() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState("all");

  useEffect(() => {
    fetchTeams();
  }, []);

  useEffect(() => {
    fetchWorkloadData();
  }, [selectedTeam, selectedStatus]);

  const fetchTeams = async () => {
    try {
      const response = await fetch(`${BASE_URL}/get_teams.php`);
      const result = await response.json();
      setTeams(Array.isArray(result) ? result : []);
    } catch {
      setTeams([]);
    }
  };

  const fetchWorkloadData = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ status: selectedStatus });
      if (selectedTeam) params.append("team_id", selectedTeam);

      const response = await fetch(
        `${BASE_URL}/statistics/tasks/getUserWorkloadDistribution.php?${params.toString()}`
      );
      const result = await response.json();
      if (result.success) setData(result.data);
      else setData(null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const getWorkloadConfig = (level) => {
    const map = {
      high: {
        label: "High Load",
        color: "text-red-600",
        bg: "bg-red-50",
        bar: "bg-red-500",
        desc: "15+ tasks",
      },
      medium: {
        label: "Moderate",
        color: "text-amber-600",
        bg: "bg-amber-50",
        bar: "bg-amber-500",
        desc: "8–14 tasks",
      },
      low: {
        label: "Light Load",
        color: "text-emerald-600",
        bg: "bg-emerald-50",
        bar: "bg-emerald-500",
        desc: "1–7 tasks",
      },
    };
    return map[level] || map.low;
  };

  const getBalanceStatus = () => {
    const s = data?.summary?.balanceStatus;
    if (s === "balanced")
      return { text: "Well Balanced", icon: CheckCircle, color: "text-emerald-600" };
    if (s === "moderate")
      return { text: "Moderate", icon: AlertCircle, color: "text-amber-600" };
    if (s === "unbalanced")
      return { text: "Unbalanced", icon: AlertCircle, color: "text-red-600" };
    return { text: "Analyzing", icon: BarChart2, color: "text-muted-foreground" };
  };

  if (loading || !data) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">
              Calculating workload distribution…
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const hasActiveFilters = selectedTeam || selectedStatus !== "all";
  const maxTasks = Math.max(...data.userWorkloads.map((u) => u.total_tasks), 1);
  const balance = getBalanceStatus();
  const BalanceIcon = balance.icon;

  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      {/* ================= HEADER ================= */}
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="p-2 bg-blue-50 rounded-lg">
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            Workload Distribution
          </CardTitle>

          <Badge variant="outline" className="flex items-center gap-1 text-xs">
            <BalanceIcon className={`w-3.5 h-3.5 ${balance.color}`} />
            {balance.text}
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground mt-1 ml-10">
          Resource allocation & capacity tracking
        </p>
      </CardHeader>

      <Separator />

      {/* ================= FILTERS ================= */}
      <CardContent className="pt-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select
            value={selectedTeam || ""}
            onChange={(e) =>
              setSelectedTeam(e.target.value ? parseInt(e.target.value) : null)
            }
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
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="input"
          >
            <option value="all">All Task Statuses</option>
            <option value="Not Started">Not Started</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
            <button
              onClick={() => {
                setSelectedTeam(null);
                setSelectedStatus("all");
              }}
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
      <div className="grid grid-cols-3 divide-x bg-muted/30 border-b">
        <SummaryStat label="Active Users" value={data.summary.totalUsers} />
        <SummaryStat label="Total Tasks" value={data.summary.totalTasks} />
        <SummaryStat label="Avg / User" value={data.summary.avgTasksPerUser} />
      </div>

      {/* ================= WORKLOAD LEVELS ================= */}
      <CardContent className="pt-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {["high", "medium", "low"].map((level) => {
            const cfg = getWorkloadConfig(level);
            const count = data.summary.workloadLevels[level] || 0;

            return (
              <div
                key={level}
                className={`p-4 rounded-lg border ${cfg.bg}`}
              >
                <p className={`text-sm font-semibold ${cfg.color}`}>
                  {cfg.label}
                </p>
                <p className="text-2xl font-bold text-foreground mt-1">
                  {count}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {cfg.desc}
                </p>
              </div>
            );
          })}
        </div>
      </CardContent>

      {/* ================= USER RANKING ================= */}
      <CardContent className="pt-2">
        <div className="flex items-center gap-2 mb-4">
          <Hash className="w-4 h-4 text-blue-600" />
          <p className="text-sm font-semibold">Resource Ranking</p>
        </div>

        {data.userWorkloads.length === 0 ? (
          <div className="text-center py-10 border border-dashed rounded-lg">
            <Users className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">
              No team members match these criteria
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
            {data.userWorkloads.map((user, idx) => {
              const cfg = getWorkloadConfig(user.workload_level);
              const width = (user.total_tasks / maxTasks) * 100;

              return (
                <div
                  key={user.user_id}
                  className="p-4 rounded-lg border bg-background hover:bg-muted/40 transition-colors"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-7 h-7 rounded-md bg-muted flex items-center justify-center text-xs font-semibold text-muted-foreground">
                        #{idx + 1}
                      </div>
                      <p className="text-sm font-semibold truncate">
                        {user.username}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-lg font-bold">{user.total_tasks}</p>
                      <p className="text-xs text-muted-foreground">
                        total tasks
                      </p>
                    </div>
                  </div>

                  <div className="h-2 rounded-full bg-muted overflow-hidden mb-2">
                    <div
                      className={`h-full ${cfg.bar}`}
                      style={{ width: `${width}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{user.not_started} new</span>
                    <span>{user.in_progress} active</span>
                    <span>{user.completed} done</span>
                    <span className="font-semibold">
                      {user.completion_rate}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SummaryStat({ label, value }) {
  return (
    <div className="py-3 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}
