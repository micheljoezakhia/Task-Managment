import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Card } from "@/components/ui/shadcn_components/card";
import { ClipboardList } from "lucide-react";
import { Link } from "react-router-dom";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const COLORS = {
  "Not Started": "#94a3b8",
  "In Progress": "#3b82f6",
  "Completed": "#10b981",
};

export default function TasksStatsCard({ filters }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!filters?.scope) return;

    if ((filters.scope === "user" || filters.scope === "team") && !filters.scopeId) {
      return;
    }

    const params = new URLSearchParams({
      scope: filters.scope,
      user_mode: filters.userMode,
      date_field: filters.dateField,
      from: filters.from,
      to: filters.to,
    });

    if (filters.teamId) params.append("team_id", filters.teamId);
    if (filters.scopeId !== null && filters.scopeId !== undefined) {
      params.append("scope_id", filters.scopeId);
    }

    fetch(`${BASE_URL}/statistics/stats_tasks.php?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setData(json.data);
        else console.error("Tasks stats error:", json.error);
      })
      .catch((err) => console.error("Tasks stats error:", err));
  }, [filters]);

  if (!data) {
    return (
      <Card className="p-4 bg-gradient-to-br from-white to-gray-50 shadow-md border border-gray-200/60">
        <div className="flex items-center justify-center space-x-2">
          <div className="h-3.5 w-3.5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-gray-600">Loading...</p>
        </div>
      </Card>
    );
  }

  const pieData = [
    { name: "Not Started", value: data.not_started },
    { name: "In Progress", value: data.in_progress },
    { name: "Completed", value: data.completed },
  ];

  return (
    <Link
      to="/statistics/tasks"
      className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-xl"
      aria-label="Open Tasks statistics (coming soon)"
    >
      <Card className="p-4 bg-gradient-to-br from-white to-gray-50/50 shadow-md hover:shadow-xl border border-gray-200/60 transition-all duration-300 group cursor-pointer">
        {/* Header */}
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className="p-1.5 bg-blue-50 rounded-lg group-hover:bg-blue-100">
            <ClipboardList className="w-4 h-4 text-blue-600" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">Tasks</h3>
        </div>

        <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-2" />

        <div className="mb-2 flex justify-center">
          <div className="px-3 py-1 bg-gray-100 rounded-full border">
            <p className="text-xs font-semibold text-gray-600">
              Total tasks:{" "}
              <span className="text-gray-900 ml-1">{data.total_tasks}</span>
            </p>
          </div>
        </div>

        <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-3" />

        {/* Chart + Legend */}
        <div className="flex items-center gap-2">
          <div className="relative h-40 w-40 flex-shrink-0">
            <div className="absolute inset-0 bg-indigo-400/10 rounded-full blur-xl" />
            <div className="relative h-full w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={32}
                    outerRadius={52}
                    paddingAngle={2}
                    strokeWidth={2}
                    stroke="#ffffff"
                  >
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={COLORS[entry.name]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="flex flex-col justify-center space-y-1.5 flex-1 min-w-0">
            {pieData.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between px-2 py-1 rounded-md bg-white/60 border border-gray-200/50 hover:bg-white hover:border-gray-300 hover:shadow-sm transition-all duration-200"
              >
                <div className="flex items-center space-x-1.5 min-w-0 flex-1">
                  <div
                    className="h-2 w-2 rounded-full shadow-sm ring-2 ring-white"
                    style={{ backgroundColor: COLORS[entry.name] }}
                  />
                  <span className="text-xs font-semibold text-gray-700 truncate">
                    {entry.name}
                  </span>
                </div>
                <div className="flex items-baseline space-x-0.5 flex-shrink-0 ml-1">
                  <span className="text-sm font-bold text-gray-900">
                    {entry.value}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </Link>
  );
}
