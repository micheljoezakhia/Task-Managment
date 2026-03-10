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
  TrendingUp,
  TrendingDown,
  Minus,
  BarChart3,
  Calendar,
  Users,
  User,
  X,
} from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function TaskCompletionTrends() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState("weekly");
  const [hoveredBar, setHoveredBar] = useState(null);

  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [teamUsers, setTeamUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  const currentYear = new Date().getFullYear();
  const years = Array.from(
    { length: currentYear - 2024 + 1 },
    (_, i) => 2025 + i
  );

  const months = [
    { value: 1, label: "Jan" },
    { value: 2, label: "Feb" },
    { value: 3, label: "Mar" },
    { value: 4, label: "Apr" },
    { value: 5, label: "May" },
    { value: 6, label: "Jun" },
    { value: 7, label: "Jul" },
    { value: 8, label: "Aug" },
    { value: 9, label: "Sep" },
    { value: 10, label: "Oct" },
    { value: 11, label: "Nov" },
    { value: 12, label: "Dec" },
  ];

  useEffect(() => {
    fetch(`${BASE_URL}/get_teams.php`)
      .then((r) => r.json())
      .then((d) => setTeams(Array.isArray(d) ? d : []))
      .catch(() => setTeams([]));
  }, []);

  useEffect(() => {
    if (!selectedTeam) {
      setTeamUsers([]);
      setSelectedUser(null);
      return;
    }

    fetch(`${BASE_URL}/get_users_per_team.php?team_id=${selectedTeam}`)
      .then((r) => r.json())
      .then((d) => setTeamUsers(d.success ? d.user_teams : []))
      .catch(() => setTeamUsers([]));
  }, [selectedTeam]);

  useEffect(() => {
    setLoading(true);

    const params = new URLSearchParams({
      timeframe,
      year: selectedYear,
    });

    if (timeframe === "daily" && selectedMonth)
      params.append("month", selectedMonth);
    if (selectedUser) params.append("user_id", selectedUser);
    else if (selectedTeam) params.append("team_id", selectedTeam);

    fetch(
      `${BASE_URL}/statistics/tasks/getTaskCompletionTrends.php?${params.toString()}`
    )
      .then((r) => r.json())
      .then((d) => d.success && setData(d.data))
      .finally(() => setLoading(false));
  }, [timeframe, selectedYear, selectedMonth, selectedTeam, selectedUser]);

  const formatPeriodLabel = (period) => {
    if (!period) return "";
    if (timeframe === "daily") {
      const date = new Date(period);
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    }
    if (timeframe === "weekly") return `W${period.split("-W")[1]}`;
    if (timeframe === "monthly")
      return new Date(period + "-01").toLocaleDateString("en-US", {
        month: "short",
      });
    return period;
  };

  const getTrendIcon = () => {
    switch (data?.summary?.trendDirection) {
      case "up":
        return <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />;
      case "down":
        return <TrendingDown className="w-3.5 h-3.5 text-rose-600" />;
      default:
        return <Minus className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  const handleResetFilters = () => {
    setSelectedTeam(null);
    setSelectedUser(null);
    setSelectedMonth(null);
    setSelectedYear(currentYear);
    setTimeframe("weekly");
  };

  if (loading || !data) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">
              Loading task completion trends...
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const maxCount = Math.max(
    ...data.completionTrends.map((i) => i.completed),
    1
  );

  const hasActiveFilters = selectedTeam || selectedUser || selectedMonth;

  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      {/* ================= HEADER ================= */}
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <div className="p-2 bg-blue-50 rounded-lg">
              <BarChart3 className="w-4 h-4 text-blue-600" />
            </div>
            Task Completion Trends
          </CardTitle>

          <Badge variant="outline" className="flex items-center gap-1 text-xs">
            {getTrendIcon()}
            {data.summary.trendDirection || "stable"}
          </Badge>
        </div>

        <p className="text-xs text-muted-foreground mt-1 ml-10">
          Performance analytics
        </p>
      </CardHeader>

      <Separator />

      {/* ================= FILTERS ================= */}
      <CardContent className="pt-4 space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <select
            value={timeframe}
            onChange={(e) => {
              setTimeframe(e.target.value);
              if (e.target.value !== "daily") setSelectedMonth(null);
            }}
            className="input"
          >
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </select>

          {timeframe !== "yearly" && (
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(+e.target.value)}
              className="input"
            >
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          )}

          {timeframe === "daily" && (
            <select
              value={selectedMonth || ""}
              onChange={(e) =>
                setSelectedMonth(e.target.value ? +e.target.value : null)
              }
              className="input"
            >
              <option value="">All Months</option>
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          )}

          <select
            value={selectedTeam || ""}
            onChange={(e) =>
              setSelectedTeam(e.target.value ? +e.target.value : null)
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
            value={selectedUser || ""}
            onChange={(e) =>
              setSelectedUser(e.target.value ? +e.target.value : null)
            }
            disabled={selectedTeam && teamUsers.length === 0}
            className="input"
          >
            <option value="">
              {selectedTeam ? "Team Members" : "All Users"}
            </option>
            {teamUsers.map((u) => (
              <option key={u.user_id} value={u.user_id}>
                {u.username}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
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
      <div className="grid grid-cols-3 divide-x bg-muted/30 border-b">
        <SummaryStat label="Total" value={data.summary.totalCompleted} />
        <SummaryStat label="Average" value={data.summary.avgPerPeriod} />
        <SummaryStat
          label="Peak"
          value={
            data.summary.peakPeriod
              ? formatPeriodLabel(data.summary.peakPeriod)
              : "N/A"
          }
          small
        />
      </div>

      {/* ================= CHART ================= */}
      <CardContent className="pt-6">
        {data.completionTrends.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <BarChart3 className="w-10 h-10 mb-2 opacity-30" />
            <p className="text-sm font-medium">
              No completion data available
            </p>
            <p className="text-xs mt-1">
              Complete tasks to see trends
            </p>
          </div>
        ) : (
          <div className="relative h-48 flex items-end gap-2">
            {data.completionTrends.map((item, idx) => {
              const heightPercent = (item.completed / maxCount) * 100;
              const isHovered = hoveredBar === idx;

              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center"
                  onMouseEnter={() => setHoveredBar(idx)}
                  onMouseLeave={() => setHoveredBar(null)}
                >
                  {isHovered && (
                    <div className="absolute -top-8 px-2 py-1 bg-foreground text-background text-xs rounded-md">
                      {formatPeriodLabel(item.period)}: {item.completed}
                    </div>
                  )}

                  <div
                    className={`w-full rounded-t transition-colors ${
                      isHovered
                        ? "bg-blue-600"
                        : "bg-blue-400 hover:bg-blue-500"
                    }`}
                    style={{
                      height: `${heightPercent}%`,
                      minHeight: item.completed ? 4 : 1,
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SummaryStat({ label, value, small }) {
  return (
    <div className="py-3 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={small ? "text-sm font-semibold" : "text-lg font-bold"}>
        {value}
      </p>
    </div>
  );
}
