import React, { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import { CheckCircle, Clock, Circle, TrendingUp } from "lucide-react";

const TaskStatusSummary = ({ userId }) => {
  const [summary, setSummary] = useState({
    Completed: 0,
    "In Progress": 0,
    "Not Started": 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!userId) return;

    const fetchSummary = async () => {
      try {
        setLoading(true);
        const response = await fetch(
          `${import.meta.env.VITE_API_BASE_URL}/get_user_task_summary.php?user_id=${userId}`
        );
        if (!response.ok) throw new Error("Failed to fetch task summary");
        const data = await response.json();
        setSummary(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchSummary();
  }, [userId]);

  if (loading) return <div>Loading task summary...</div>;
  if (error) return <div className="text-red-600">Error: {error}</div>;

  const totalTasks =
    summary.Completed + summary["In Progress"] + summary["Not Started"];

  const statusItems = [
    { label: "Completed", value: summary.Completed, icon: CheckCircle, color: "text-green-600" },
    { label: "In Progress", value: summary["In Progress"], icon: Clock, color: "text-blue-600" },
    { label: "Not Started", value: summary["Not Started"], icon: Circle, color: "text-gray-600" },
  ];

  return (
    <Card className="w-full max-w-4xl shadow-sm border-gray-200">
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Task Overview</h2>
              <p className="text-sm text-gray-600">Current status summary</p>
            </div>
          </div>

          <div className="text-right text-gray-700 font-semibold">
            Total Tasks: {totalTasks}
          </div>
        </div>

        {/* Status Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {statusItems.map((item) => {
            const IconComponent = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center gap-3 p-4 rounded-lg border border-gray-200 bg-gray-50"
              >
                <IconComponent className={`${item.color} w-5 h-5`} />
                <div>
                  <div className="text-xl font-bold text-gray-900">{item.value}</div>
                  <div className="text-sm text-gray-600">{item.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
};

export default TaskStatusSummary;
