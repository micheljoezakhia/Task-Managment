import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Card } from "@/components/ui/shadcn_components/card";
import { Headphones } from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

const COLORS = {
  Pending: "#fbbf24",
  "In Progress": "#60a5fa",
  Completed: "#34d399",
  Cancelled: "#f87171",
};

export default function AfterSalesStatsCard({ filters }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    // For scope=all, scopeId can be null, so we check scope instead
    if (!filters?.scope) return;
    
    // For user/team scopes, we still need scopeId
    if ((filters.scope === 'user' || filters.scope === 'team') && !filters.scopeId) {
      return;
    }

    const params = new URLSearchParams({
      scope: filters.scope,
      from: filters.from,
      to: filters.to,
    });

    if (filters.teamId) {
      params.append("team_id", filters.teamId);
    }

    if (filters.scopeId !== null && filters.scopeId !== undefined) {
      params.append("scope_id", filters.scopeId);
    }

    fetch(`${BASE_URL}/statistics/stats_aftersales.php?${params.toString()}`)
  .then(res => res.json())
  .then(json => {
    if (json.success) {
      setData(json.data);
    } else {
      console.error("AfterSales stats error:", json.error);
      setData(null);
    }
  })
  .catch(err => {
    console.error("AfterSales stats error:", err);
    setData(null);
  });
  }, [filters]);

  /* 🔒 GUARD FIRST — ALWAYS */
  if (!data || !data.by_status) {
    return (
      <Card className="p-4 bg-gradient-to-br from-white to-gray-50 shadow-md border border-gray-200/60">
        <div className="flex items-center justify-center space-x-2">
          <div className="h-3.5 w-3.5 rounded-full border-2 border-green-500 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-gray-600">Loading...</p>
        </div>
      </Card>
    );
  }

  const pieData = Object.entries(data.by_status).map(
    ([status, value]) => ({
      name: status,
      value,
    })
  );

  return (
    <Card className="p-4 bg-gradient-to-br from-white to-gray-50/50 shadow-md hover:shadow-xl border border-gray-200/60 transition-all duration-300">
      {/* Header */}
      <div className="flex items-center justify-center gap-2 mb-2">
        <div className="p-1.5 bg-green-50 rounded-lg">
          <Headphones className="w-4 h-4 text-green-600" />
        </div>
        <h3 className="text-2xl font-bold text-gray-900">
          After Sales
        </h3>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-2" />

      {/* Total */}
      <div className="mb-2 flex justify-center">
        <div className="px-3 py-1 bg-gray-100 rounded-full border">
          <p className="text-xs font-semibold text-gray-600">
            Total After Sales:
            <span className="text-gray-900 ml-1">{data.total}</span>
          </p>
        </div>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-3" />

      {/* Chart + Legend */}
      <div className="flex items-center gap-2">
        <div className="relative h-40 w-40 flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                innerRadius={32}
                outerRadius={52}
                paddingAngle={2}
                stroke="#fff"
                strokeWidth={2}
              >
                {pieData.map(entry => (
                  <Cell
                    key={entry.name}
                    fill={COLORS[entry.name] || "#e5e7eb"}
                  />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-col space-y-1.5 flex-1">
          {pieData.map(entry => (
            <div
              key={entry.name}
              className="flex items-center justify-between px-2 py-1 rounded-md bg-white/60 border border-gray-200/50"
            >
              <div className="flex items-center gap-1.5">
                <div
                  className="h-2 w-2 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: COLORS[entry.name] }}
                />
                <span className="text-xs font-semibold text-gray-700">
                  {entry.name}
                </span>
              </div>
              <span className="text-sm font-bold text-gray-900">
                {entry.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}