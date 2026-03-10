import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const TASK_STATUS = {
  NOT_STARTED: "Not Started",
  IN_PROGRESS:  "In Progress",
  COMPLETED:    "Completed",
};

function decodeHtml(html) {
  if (!html) return "";
  const txt = document.createElement("textarea");
  txt.innerHTML = html;
  return txt.value;
}

function daysBetween(a, b) {
  return (a - b) / (1000 * 60 * 60 * 24);
}

function SmartDescription({ text }) {
  if (!text) {
    return (
      <p className="text-muted-foreground italic text-sm">No description provided.</p>
    );
  }

  return (
    <div
      className="prose max-w-none text-sm text-zinc-700 leading-relaxed overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: decodeHtml(text) }}
    />
  );
}


function CircularProgress({ progress, size = 120, strokeWidth = 12 }) {
  const radius        = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset        = circumference - (progress / 100) * circumference;

  return (
    <svg width={size} height={size} className="mx-auto">
      <circle
        stroke="#e5e7eb"
        fill="transparent"
        strokeWidth={strokeWidth}
        r={radius}
        cx={size / 2}
        cy={size / 2}
      />
      <circle
        stroke="#22c55e"
        fill="transparent"
        strokeWidth={strokeWidth}
        r={radius}
        cx={size / 2}
        cy={size / 2}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 0.3s ease" }}
      />
      <text
        x="50%"
        y="50%"
        dominantBaseline="middle"
        textAnchor="middle"
        fontSize={size * 0.25}
        fill="#16a34a"
        fontWeight="bold"
      >
        {progress}%
      </text>
    </svg>
  );
}


function StatCard({ label, value, highlight = false }) {
  return (
    <div
      className={`rounded-lg p-4 shadow-sm ${
        highlight ? "bg-red-50 text-red-700" : "bg-gray-100 text-gray-800"
      }`}
    >
      <p className="font-bold text-2xl">{value}</p>
      <p className="text-xs font-medium text-gray-500">{label}</p>
    </div>
  );
}

const EMPTY_STATS = {
  total:             0,
  notStarted:        0,
  inProgress:        0,
  completed:         0,
  overdue:           0,
  upcomingDeadlines: 0,
};

export default function ProjectOverview({ project, onClose }) {
  const { isAdmin, userId, teamsLed } = useAuth();

  const [progressPercent, setProgressPercent] = useState(0);
  const [taskStats, setTaskStats]             = useState(EMPTY_STATS);
  const [loading, setLoading]                 = useState(true);
  const [error, setError]                     = useState(null);

  useEffect(() => {
    if (!project) return;

    let cancelled = false;

    const fetchData = async () => {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(`${BASE_URL}/GetProjectTasks.php`, {
          method:  "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            isAdmin,
            userId,
            projectId: project.id,
            teamsLed:  teamsLed || [],
          }),
        });

        if (!res.ok) throw new Error(`Server error: ${res.status}`);

        const json = await res.json();

        if (cancelled) return;

        if (!json.tasks || json.tasks.length === 0) {
          setProgressPercent(0);
          setTaskStats(EMPTY_STATS);
          return;
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0); // normalize to midnight for fair date comparison

        let notStartedCount = 0;
        let inProgressCount = 0;
        let completedCount  = 0;
        let overdueCount    = 0;
        let upcomingCount   = 0;

        json.tasks.forEach((task) => {
          switch (task.status) {
            case TASK_STATUS.COMPLETED:
              completedCount++;
              break;
            case TASK_STATUS.IN_PROGRESS:
              inProgressCount++;
              break;
            case TASK_STATUS.NOT_STARTED:
            default:
              notStartedCount++;
              break;
          }

          // ── Deadline analysis (only for incomplete tasks) ─────────────────
          if (task.status !== TASK_STATUS.COMPLETED && task.due_date) {
            const dueDate = new Date(task.due_date);
            dueDate.setHours(0, 0, 0, 0);

            if (dueDate < today) {
              overdueCount++;
            } else if (daysBetween(dueDate, today) <= 7) {
              upcomingCount++;
            }
          }
        });

        const total    = json.tasks.length;
        const progress = total > 0 ? Math.round((completedCount / total) * 100) : 0;

        setProgressPercent(progress);
        setTaskStats({
          total,
          notStarted:        notStartedCount,
          inProgress:        inProgressCount,
          completed:         completedCount,
          overdue:           overdueCount,
          upcomingDeadlines: upcomingCount,
        });
      } catch (err) {
        if (!cancelled) {
          console.error("Error fetching project overview:", err);
          setError("Failed to load task data.");
          setProgressPercent(0);
          setTaskStats(EMPTY_STATS);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [project, isAdmin, userId, teamsLed]);

  return (
    <div className="fixed inset-0 backdrop-blur-sm bg-white/10 flex justify-center items-start p-4 z-50 overflow-auto">
      <Card className="max-w-xl w-full mt-20 relative">
        <CardHeader className="text-2xl flex justify-between items-center p-4 border-b">
          <CardTitle>{project.name} Overview</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close overview">
            <X />
          </Button>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          <SmartDescription text={project.description} />
          <div className="grid grid-cols-2 gap-6 text-l text-gray-600">
            <div className="space-y-1">
              <p><strong>Location:</strong>   {project.location   || "N/A"}</p>
              <p><strong>Start Date:</strong> {project.start_date || "N/A"}</p>
              <p><strong>End Date:</strong>   {project.end_date   || "N/A"}</p>
              <p><strong>Status:</strong>     {project.status     || "N/A"}</p>
            </div>
            <div className="flex justify-center">
              {loading ? (
                <div className="flex items-center justify-center w-[120px] h-[120px] text-sm text-gray-400">
                  Loading…
                </div>
              ) : (
                <CircularProgress progress={progressPercent} />
              )}
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-500 text-center">{error}</p>
          )}

          {/* Task status breakdown */}
          <div className="grid grid-cols-3 gap-4 text-center">
            <StatCard label="Not Started" value={taskStats.notStarted} />
            <StatCard label="In Progress" value={taskStats.inProgress} />
            <StatCard label="Completed"   value={taskStats.completed}  />
          </div>

          {/* Deadline health */}
          <div className="grid grid-cols-2 gap-4 text-center">
            <StatCard label="Due Within 7 Days" value={taskStats.upcomingDeadlines} />
            <StatCard label="Overdue"            value={taskStats.overdue} highlight={taskStats.overdue > 0} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}