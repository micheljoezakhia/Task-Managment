import { useEffect, useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { Card } from "@/components/ui/shadcn_components/card";
import { Boxes } from "lucide-react";
import { useNavigate } from "react-router-dom";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const COLORS = {
  "Pending Orders": "#3b82f6",
  "Completed Orders": "#10b981",
  "Cancelled Orders": "#ef4444",
};

export default function InventoryStatsCard({filters}) {
  const [data, setData] = useState(null);
const navigate = useNavigate();

const goToInventoryStats = () => {
  navigate("/statistics/inventory");
};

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

// NEW: always send team_id if present
if (filters.teamId) {
  params.append("team_id", filters.teamId);
}

// Existing behavior
if (filters.scopeId !== null && filters.scopeId !== undefined) {
  params.append("scope_id", filters.scopeId);
}

fetch(`${BASE_URL}/statistics/stats_inventory.php?${params.toString()}`)
  .then(res => res.json())
  .then(json => {
    if (json.success) {
      setData(json.data);
    } else {
      console.error("Inventory stats error:", json.error);
    }
  })
  .catch(err => console.error("Inventory stats error:", err));

  }, [filters]);

  if (!data) {
    return (
      <Card className="p-4 bg-gradient-to-br from-white to-gray-50 shadow-md border border-gray-200/60">
        <div className="flex items-center justify-center space-x-2">
          <div className="h-3.5 w-3.5 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-gray-600">Loading...</p>
        </div>
      </Card>
    );
  }

  const pieData = [
    { name: "Pending Orders", value: data.orders_pending },
    { name: "Completed Orders", value: data.orders_completed },
    { name: "Cancelled Orders", value: data.orders_cancelled },
  ];

  return (
      <Card
        role="button"
        tabIndex={0}
        onClick={goToInventoryStats}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            goToInventoryStats();
          }
        }}
        className="p-4 bg-gradient-to-br from-white to-gray-50/50 shadow-md hover:shadow-xl border border-gray-200/60 transition-all duration-300 group cursor-pointer hover:-translate-y-[1px] focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
      >      
      {/* Header with Icon and Title */}
      <div className="flex items-center justify-center gap-2 mb-2">
        <div className="p-1.5 bg-indigo-50 rounded-lg group-hover:bg-indigo-100 transition-colors duration-300">
          <Boxes className="w-4 h-4 text-indigo-600" />
        </div>
        <h3 className="text-2xl font-bold text-gray-900 tracking-tight">
          Inventory
        </h3>
      </div>
      
      {/* Subtle Divider with Gradient */}
      <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-2" />

      {/* Total with Badge Style */}
      <div className="mb-2 flex justify-center">
        <div className="px-3 py-1 bg-gray-100 rounded-full border border-gray-200">
          <p className="text-xs font-semibold text-gray-600 tracking-wide">
            Total Orders: <span className="text-gray-900 ml-1">{data.total_orders}</span>
          </p>
        </div>
      </div>

      {/* Subtle Divider */}
      <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-3" />

      {/* Chart + Legend */}
      <div className="flex items-center gap-2">
        {/* Pie Chart with Glow Effect */}
        <div className="relative h-40 w-40 flex-shrink-0">
          <div className="absolute inset-0 bg-indigo-400/10 rounded-full blur-xl"></div>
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
                  {pieData.map(entry => (
                    <Cell
                      key={entry.name}
                      fill={COLORS[entry.name]}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Legend with Enhanced Cards */}
        <div className="flex flex-col justify-center space-y-1.5 flex-1 min-w-0">
          {pieData.map(entry => (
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
  );
}