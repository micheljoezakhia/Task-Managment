import { useEffect, useState } from "react";
import { Card } from "@/components/ui/shadcn_components/card";
import { Car } from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function CarsStatsCard({ filters }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // For scope=all, scopeId can be null, so we check scope instead
    if (!filters?.scope) return;
    
    // For user/team scopes, we still need scopeId
    if ((filters.scope === 'user' || filters.scope === 'team') && !filters.scopeId) {
      return;
    }

    // Date range is required for cars (overlap logic)
    if (!filters?.from || !filters?.to) {
      return;
    }

    const params = new URLSearchParams({
      scope: filters.scope,
      from: filters.from,
      to: filters.to,
    });

    // ✅ NEW: send team_id when available
    if (filters.teamId) {
      params.append("team_id", filters.teamId);
    }

    // Existing
    if (filters.scopeId !== null && filters.scopeId !== undefined) {
      params.append("scope_id", filters.scopeId);
    }

    setLoading(true);
    fetch(`${BASE_URL}/statistics/stats_cars.php?${params.toString()}`)
      .then(res => res.json())
      .then(json => {
        if (json.success) {
          setData(json.data);
        } else {
          console.error("Cars stats error:", json.error);
          setData(null);
        }
      })
      .catch(err => {
        console.error("Cars stats fetch failed:", err);
        setData(null);
      })
      .finally(() => setLoading(false));

  }, [filters]);

  /* ----------------------------------------
     Loading / empty states
  ---------------------------------------- */
  if (loading || !data) {
    return (
      <Card className="p-4 bg-white shadow-sm border border-gray-200">
        <div className="flex items-center justify-center gap-2 text-gray-500 text-sm">
          <div className="h-4 w-4 rounded-full border-2 border-gray-400 border-t-transparent animate-spin" />
          Loading car bookings…
        </div>
      </Card>
    );
  }

  /* ----------------------------------------
     Render
  ---------------------------------------- */
  return (
    <Card className="p-4 bg-gradient-to-br from-white to-gray-50 shadow-md border border-gray-200/60 hover:shadow-lg transition-all">
      {/* Header */}
      <div className="flex items-center justify-center gap-2 mb-2">
        <div className="p-1.5 bg-cyan-50 rounded-lg">
          <Car className="w-4 h-4 text-cyan-600" />
        </div>
        <h3 className="text-2xl font-bold text-gray-900">
          Car Bookings
        </h3>
      </div>

      <div className="h-px bg-gradient-to-r from-transparent via-gray-300 to-transparent mb-3" />

      {/* Total */}
      <div className="flex justify-center mb-3">
        <div className="px-3 py-1 bg-gray-100 rounded-full border text-xs font-semibold text-gray-700">
          Total Bookings:
          <span className="text-gray-900 ml-1">
            {data.total_bookings}
          </span>
        </div>
      </div>

      {/* Stats */}
      <div className="space-y-1.5">
        <StatRow label="Active" value={data.active_bookings} color="bg-emerald-500" />
        <StatRow label="Upcoming" value={data.upcoming_bookings} color="bg-blue-500" />
        <StatRow label="Completed" value={data.completed_bookings} color="bg-gray-400" />
      </div>
    </Card>
  );
}

/* ----------------------------------------
   Small helper row
---------------------------------------- */
function StatRow({ label, value, color }) {
  return (
    <div className="flex items-center justify-between px-2 py-1.5 rounded-md bg-white/70 border border-gray-200/60">
      <div className="flex items-center gap-1.5">
        <div className={`h-2 w-2 rounded-full ${color} ring-2 ring-white`} />
        <span className="text-xs font-semibold text-gray-700">{label}</span>
      </div>
      <span className="text-sm font-bold text-gray-900">{value}</span>
    </div>
  );
}