// TaskStatusDistribution.jsx
import { useState, useEffect } from "react";
import { Card } from "@/components/ui/shadcn_components/card";
import { CheckCircle2, Clock, PlayCircle, Loader2 } from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function TaskStatusDistribution() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStatusStats();
  }, []);

  const fetchStatusStats = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${BASE_URL}/statistics/tasks/getTaskStatusDistribution.php`);
      const data = await response.json();

      if (data.success) {
        setStats(data.data);
      } else {
        console.error("Task status stats error:", data.error);
        setStats(null);
      }
    } catch (err) {
      console.error("Task status stats error:", err);
      setStats(null);
    } finally {
      setLoading(false);
    }
  };

  const statusConfig = {
    "Not Started": {
      icon: Clock,
      color: "text-gray-600",
      bgColor: "bg-gray-100",
      borderColor: "border-gray-200",
      fillColor: "bg-gray-600",
    },
    "In Progress": {
      icon: PlayCircle,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
      borderColor: "border-blue-200",
      fillColor: "bg-blue-600",
    },
    Completed: {
      icon: CheckCircle2,
      color: "text-green-600",
      bgColor: "bg-green-50",
      borderColor: "border-green-200",
      fillColor: "bg-green-600",
    },
  };

  /* 🔒 GUARD FIRST — ALWAYS */
  if (loading || !stats) {
    return (
      <Card className="p-6 bg-gradient-to-br from-white to-gray-50 shadow-md border border-gray-200/60">
        <div className="flex items-center justify-center space-x-2 py-8">
          <div className="h-3.5 w-3.5 rounded-full border-2 border-blue-500 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-gray-600">Loading status distribution...</p>
        </div>
      </Card>
    );
  }

  const total = stats?.total || 0;

  return (
    <Card className="p-6 bg-gradient-to-br from-white to-gray-50/50 shadow-md hover:shadow-xl border border-gray-200/60 transition-all duration-300">
      <div className="mb-4">
        <h3 className="text-lg font-bold text-gray-900">Task Status Distribution</h3>
        <p className="text-sm text-gray-600">Overview of all tasks by current status</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats?.statusBreakdown?.map((item) => {
          const config = statusConfig[item.status] || statusConfig["Not Started"];
          const Icon = config.icon;
          const percentage = total > 0 ? ((item.count / total) * 100).toFixed(1) : 0;

          return (
            <div
              key={item.status}
              className={`p-4 rounded-lg border-2 ${config.borderColor} ${config.bgColor} transition hover:shadow-md`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-lg bg-white`}>
                  <Icon className={`w-5 h-5 ${config.color}`} />
                </div>
                <span className="text-2xl font-bold text-gray-900">{item.count}</span>
              </div>

              <div>
                <p className="text-sm font-semibold text-gray-900">{item.status}</p>
                <p className="text-xs text-gray-600 mt-1">{percentage}% of total tasks</p>
              </div>

              {/* Progress bar */}
              <div className="mt-3 w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${config.fillColor}`}
                  style={{ width: `${percentage}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-gray-700">Total Tasks</span>
          <span className="text-lg font-bold text-gray-900">{total}</span>
        </div>
      </div>
    </Card>
  );
}