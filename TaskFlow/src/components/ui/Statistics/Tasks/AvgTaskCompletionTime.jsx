import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/shadcn_components/card";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Clock, Calendar, Users, User, Layers, X } from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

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

function clamp(n, min, max) {
  if (n == null || Number.isNaN(n)) return null;
  return Math.max(min, Math.min(max, n));
}

function isoWeekNumber(date) {
  // returns ISO week number (1-53)
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7; // Mon=1..Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // move to Thursday of this week
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return weekNo;
}

function getWeeksForMonth(year, month1to12) {
  // ISO weeks that overlap the given month
  const monthIndex = month1to12 - 1;
  const start = new Date(year, monthIndex, 1);
  const end = new Date(year, monthIndex + 1, 0); // last day of month

  const weeksSet = new Set();
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    weeksSet.add(isoWeekNumber(d));
  }

  return Array.from(weeksSet).sort((a, b) => a - b);
}

export default function AvgTaskCompletionTime() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  // filters
  const [timeframe, setTimeframe] = useState("monthly"); // all | yearly | monthly | weekly | daily
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(null);
  const [selectedWeek, setSelectedWeek] = useState(null);
  const [selectedDay, setSelectedDay] = useState("");

  const [teams, setTeams] = useState([]);
  const [selectedTeam, setSelectedTeam] = useState(null);

  const [teamUsers, setTeamUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);

  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);

  const [hovered, setHovered] = useState(null);

  const currentYear = new Date().getFullYear();
  const years = useMemo(() => {
    const start = 2025; // adjust if needed
    return Array.from({ length: currentYear - start + 1 }, (_, i) => start + i);
  }, [currentYear]);

const weeks = useMemo(() => {
  // if month is selected → weeks in that month only
  if (selectedMonth) return getWeeksForMonth(selectedYear, selectedMonth);

  // otherwise full year range
  return Array.from({ length: 53 }, (_, i) => i + 1);
}, [selectedYear, selectedMonth]);

  // --- Load teams
  useEffect(() => {
    fetch(`${BASE_URL}/get_teams.php`)
      .then((r) => r.json())
      .then((d) => setTeams(Array.isArray(d) ? d : []))
      .catch(() => setTeams([]));
  }, []);

  // --- Load templates (filtered by team when available)
useEffect(() => {
  const controller = new AbortController();

  const url = selectedTeam
    ? `${BASE_URL}/get_task_templates.php?team_id=${selectedTeam}`
    : `${BASE_URL}/get_task_templates.php`;

  fetch(url, { signal: controller.signal })
    .then((r) => r.json())
    .then((d) => {
      if (Array.isArray(d?.templates)) {
        setTemplates(d.templates);
      } else {
        setTemplates([]);
      }
    })
    .catch((e) => {
      if (e.name !== "AbortError") {
        console.error("Template fetch error:", e);
        setTemplates([]);
      }
    });

  return () => controller.abort();
}, [selectedTeam]);

  // --- Load team users on team change
  useEffect(() => {
    if (!selectedTeam) {
      setTeamUsers([]);
      setSelectedUser(null);
      return;
    }

    fetch(`${BASE_URL}/get_users_per_team.php?team_id=${selectedTeam}`)
      .then((r) => r.json())
      .then((d) => setTeamUsers(d?.success ? (d.user_teams || []) : []))
      .catch(() => setTeamUsers([]));
  }, [selectedTeam]);

  // If user picks a specific day, we can auto-derive year/month (nice UX, no forced)
  useEffect(() => {
    if (!selectedDay) return;
    const dt = new Date(selectedDay);
    if (Number.isNaN(dt.getTime())) return;

    setSelectedYear(dt.getFullYear());
    setSelectedMonth(dt.getMonth() + 1);
    // week is optional; we leave it unless you want strict ISO computation
  }, [selectedDay]);

  const fetchAvg = async () => {
    try {
      setLoading(true);

      const params = new URLSearchParams({ timeframe });

      // date filters are optional, but very useful:
      if (timeframe !== "all") params.append("year", String(selectedYear));
      if (selectedMonth) params.append("month", String(selectedMonth));
      if (selectedWeek) params.append("week", String(selectedWeek));
      if (selectedDay) params.append("day", selectedDay);

      // scope filters:
      if (selectedTemplate) params.append("template_id", String(selectedTemplate));
      if (selectedUser) params.append("user_id", String(selectedUser));
      else if (selectedTeam) params.append("team_id", String(selectedTeam));

      const r = await fetch(
        `${BASE_URL}/statistics/tasks/getAvgTaskCompletionTime.php?${params.toString()}`
      );
      const d = await r.json();
      if (d?.success) setData(d.data);
      else setData(null);
    } catch (e) {
      console.error(e);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAvg();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    timeframe,
    selectedYear,
    selectedMonth,
    selectedWeek,
    selectedDay,
    selectedTeam,
    selectedUser,
    selectedTemplate,
  ]);

  const handleClear = () => {
    setTimeframe("monthly");
    setSelectedYear(new Date().getFullYear());
    setSelectedMonth(null);
    setSelectedWeek(null);
    setSelectedDay("");
    setSelectedTeam(null);
    setSelectedUser(null);
    setSelectedTemplate(null);
  };

  const hasFilters =
    timeframe !== "monthly" ||
    selectedMonth ||
    selectedWeek ||
    selectedDay ||
    selectedTeam ||
    selectedUser ||
    selectedTemplate;

  const trend = data?.trend || [];
  const maxAvgDays = Math.max(...trend.map((t) => Number(t.avgDays || 0)), 1);

  const selectedTeamName = selectedTeam
    ? teams.find((t) => Number(t.id) === Number(selectedTeam))?.name
    : null;

  const selectedUserName = selectedUser
    ? teamUsers.find((u) => Number(u.user_id) === Number(selectedUser))?.username
    : null;

  const selectedTemplateName = selectedTemplate
    ? templates.find((t) => Number(t.id) === Number(selectedTemplate))?.name
    : null;

  if (loading) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center gap-2">
            <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">
              Loading average completion time...
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!data) {
    return (
      <Card>
        <CardContent className="p-8">
          <p className="text-sm text-muted-foreground">
            No data available for the selected filters.
          </p>
        </CardContent>
      </Card>
    );
  }

  const avgDays = data.summary.avgDays;
  const avgHours = data.summary.avgHours;
  const completedCount = data.summary.completedCount;

  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      {/* ================= HEADER ================= */}
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <div className="p-2 bg-slate-50 rounded-lg border">
                <Clock className="w-4 h-4 text-slate-700" />
              </div>
              Avg Task Completion Time
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1 ml-10">
              Based on completed tasks: <span className="font-medium">updated_at − start_date/created_at</span>
            </p>
          </div>

          <Badge variant="outline" className="text-xs">
            {timeframe === "all" ? "All time" : timeframe}
          </Badge>
        </div>
      </CardHeader>

      <Separator />

      {/* ================= FILTERS ================= */}
      <CardContent className="pt-4 space-y-3">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {/* timeframe */}
          <div className="md:col-span-2">
            <label className="block text-[11px] text-muted-foreground mb-1">
              Timeframe
            </label>
            <select
              value={timeframe}
              onChange={(e) => {
                const v = e.target.value;
                setTimeframe(v);
                // keep filters but avoid confusing combos
                if (v === "all") {
                  setSelectedMonth(null);
                  setSelectedWeek(null);
                  setSelectedDay("");
                }
              }}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm"
            >
              <option value="all">All time</option>
              <option value="yearly">Year</option>
              <option value="monthly">Month</option>
              <option value="weekly">Week</option>
              <option value="daily">Day</option>
            </select>
          </div>

          {/* year */}
          <div>
            <label className="block text-[11px] text-muted-foreground mb-1">
              Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              disabled={timeframe === "all"}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm disabled:bg-slate-50"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* month */}
          <div>
            <label className="block text-[11px] text-muted-foreground mb-1">
              Month
            </label>
            <select
              value={selectedMonth || ""}
              onChange={(e) =>
                setSelectedMonth(e.target.value ? Number(e.target.value) : null)
              }
              disabled={timeframe === "all"}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm disabled:bg-slate-50"
            >
              <option value="">All</option>
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* week */}
          <div>
            <label className="block text-[11px] text-muted-foreground mb-1">
              Week
            </label>
            <select
              value={selectedWeek || ""}
              onChange={(e) =>
                setSelectedWeek(e.target.value ? clamp(Number(e.target.value), 1, 53) : null)
              }
              disabled={timeframe === "all"}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm disabled:bg-slate-50"
            >
              <option value="">All</option>
              {weeks.map((w) => (
                <option key={w} value={w}>
                  W{String(w).padStart(2, "0")}
                </option>
              ))}
            </select>
          </div>

          {/* day */}
          <div>
            <label className="block text-[11px] text-muted-foreground mb-1 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Day
            </label>
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              disabled={timeframe === "all"}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm disabled:bg-slate-50"
            />
          </div>

          {/* team */}
          <div className="md:col-span-2">
            <label className="block text-[11px] text-muted-foreground mb-1 flex items-center gap-1">
              <Users className="w-3.5 h-3.5" /> Team
            </label>
            <select
              value={selectedTeam || ""}
              onChange={(e) => {
                const v = e.target.value ? Number(e.target.value) : null;
                setSelectedTeam(v);
                setSelectedUser(null); 
                setSelectedTemplate(null);
              }}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm"
            >
              <option value="">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* user */}
          <div className="md:col-span-2">
            <label className="block text-[11px] text-muted-foreground mb-1 flex items-center gap-1">
              <User className="w-3.5 h-3.5" /> User
            </label>
            <select
              value={selectedUser || ""}
              onChange={(e) => setSelectedUser(e.target.value ? Number(e.target.value) : null)}
              disabled={selectedTeam && teamUsers.length === 0}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm disabled:bg-slate-50"
            >
              <option value="">
                {selectedTeam ? "Team members" : "All users (team filter first)"}
              </option>
              {teamUsers.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.username}
                </option>
              ))}
            </select>
          </div>

          {/* template */}
          <div className="md:col-span-2">
            <label className="block text-[11px] text-muted-foreground mb-1 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" /> Template
            </label>
            <select
              value={selectedTemplate || ""}
              onChange={(e) => setSelectedTemplate(e.target.value ? Number(e.target.value) : null)}
              className="w-full h-9 px-3 rounded-md border bg-white text-sm"
            >
              <option value="">All templates</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between pt-2">
            <div className="flex flex-wrap gap-2">
              {selectedTemplateName && (
                <Badge variant="secondary" className="text-xs">
                  Template: {selectedTemplateName}
                </Badge>
              )}
              {selectedUserName && (
                <Badge variant="secondary" className="text-xs">
                  User: {selectedUserName}
                </Badge>
              )}
              {selectedTeamName && !selectedUserName && (
                <Badge variant="secondary" className="text-xs">
                  Team: {selectedTeamName}
                </Badge>
              )}
              {selectedDay && (
                <Badge variant="secondary" className="text-xs">
                  Day: {selectedDay}
                </Badge>
              )}
              {selectedWeek && (
                <Badge variant="secondary" className="text-xs">
                  Week: W{String(selectedWeek).padStart(2, "0")}
                </Badge>
              )}
              {selectedMonth && (
                <Badge variant="secondary" className="text-xs">
                  Month: {months.find((m) => m.value === selectedMonth)?.label} {selectedYear}
                </Badge>
              )}
            </div>

            <button
              onClick={handleClear}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="w-3 h-3" /> Clear
            </button>
          </div>
        )}
      </CardContent>

      <Separator />

      {/* ================= SUMMARY ================= */}
      <div className="grid grid-cols-3 divide-x bg-muted/30 border-b">
        <SummaryStat label="Avg Days" value={avgDays ?? "N/A"} />
        <SummaryStat label="Avg Hours" value={avgHours ?? "N/A"} />
        <SummaryStat label="Completed" value={completedCount} />
      </div>

      {/* ================= TREND ================= */}
      <CardContent className="pt-6">
        {trend.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <p className="text-sm font-medium">No completed tasks found</p>
            <p className="text-xs mt-1">Try widening filters (year/month/team/template).</p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Trend (Avg days)</p>
              <p className="text-xs text-muted-foreground">
                {timeframe === "all" ? "Single bucket" : `Grouped by ${timeframe}`}
              </p>
            </div>

            <div className="relative h-48 flex items-end gap-2">
              {trend.map((item, idx) => {
                const val = Number(item.avgDays || 0);
                const height = (val / maxAvgDays) * 100;
                const isHovered = hovered === idx;

                return (
                  <div
                    key={`${item.period}-${idx}`}
                    className="flex-1 flex flex-col items-center"
                    onMouseEnter={() => setHovered(idx)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    {isHovered && (
                      <div className="absolute -top-9 px-2 py-1 bg-foreground text-background text-xs rounded-md">
                        {item.period}: {item.avgDays ?? "N/A"} days ({item.completedCount} tasks)
                      </div>
                    )}

                    <div
                      className={`w-full rounded-t transition-colors ${
                        isHovered ? "bg-slate-800" : "bg-slate-400 hover:bg-slate-500"
                      }`}
                      style={{
                        height: `${Math.max(height, item.completedCount ? 4 : 1)}%`,
                        minHeight: item.completedCount ? 4 : 1,
                      }}
                    />
                    <div className="mt-2 text-[10px] text-muted-foreground truncate w-full text-center">
                      {item.period}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-xs text-muted-foreground">
              Note: Completion time is measured using <span className="font-medium">updated_at</span> when status is Completed.
            </div>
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
      <p className="text-lg font-bold text-slate-900">{value}</p>
    </div>
  );
}
