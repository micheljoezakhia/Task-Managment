import React, { useEffect, useState, useContext } from "react";
import { AuthContext } from "@/hooks/AuthContext";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import TaskProgressBar from "../Projects/TaskProgressBar";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TasksDueToday() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { isAdmin, userId, teamIds } = useContext(AuthContext);

  useEffect(() => {
    if (isAdmin === null) return;

    const params = new URLSearchParams();
    params.append("is_admin", isAdmin ? "1" : "0");
    if (!isAdmin) {
      params.append("user_id", userId);
    }

    fetch(`${BASE_URL}/task_today.php?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        return res.json();
      })
      .then((data) => {
        setTasks(Array.isArray(data.tasks) ? data.tasks : []);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [isAdmin, userId, teamIds]);

  if (loading) return <div>Loading tasks...</div>;
  if (error) return <div className="text-red-600">Error: {error}</div>;

  const today = new Date();
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  const isBeforeToday = (dateStr) => dateStr && new Date(dateStr) < startOfToday;
  const isToday = (dateStr) => {
    if (!dateStr) return false;
    const date = new Date(dateStr);
    return date >= startOfToday && date < endOfToday;
  };
  const isUpcoming = (dateStr) => dateStr && new Date(dateStr) >= endOfToday;

  const overdueTasks = tasks.filter(
    (task) => task.status !== "Completed" && isBeforeToday(task.due_date)
  );
  const dueTodayTasks = tasks.filter(
    (task) => task.status !== "Completed" && isToday(task.due_date)
  );
  const upcomingTasks = tasks.filter(
    (task) => task.status !== "Completed" && isUpcoming(task.due_date)
  );

  // Single unified handler - goes to daily logs
  const handleTaskClick = (task) => {
    navigate("/daily-log", {
      state: {
        taskId: task.id,
        subtaskId: task.subtask_id || null,
      },
    });
  };

  const renderTask = (task) => (
    <li
      key={task.id}
      className="bg-white border border-slate-200 rounded-lg hover:border-slate-300 transition-colors cursor-pointer"
      onClick={() => handleTaskClick(task)}
    >
      <div className="p-4">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-slate-900 truncate">
              {task.template_name || t("task_untitled_template")}
            </h3>
            {task.description && (
              <p className="text-xs text-slate-600 line-clamp-1 mt-0.5">
                {task.description}
              </p>
            )}
          </div>
          <span
            className={`flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
              task.status === "Completed"
                ? "bg-emerald-50 text-emerald-700"
                : task.status === "In Progress"
                ? "bg-blue-50 text-blue-700"
                : "bg-slate-50 text-slate-700"
            }`}
          >
            {task.status || t("task_pending")}
          </span>
        </div>

        {/* Metadata Row */}
        <div className="flex items-center gap-4 text-xs text-slate-600 mb-3">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-500">{t("task_project")}:</span>
            <span className="text-slate-900">{task.project_name || "N/A"}</span>
          </div>

          {task.due_date && (
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="font-medium text-slate-500">{t("task_due")}:</span>
              <span className="text-slate-900">
                {new Date(task.due_date).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>

        {/* Progress Bar - No separate click handler needed */}
        <div className="hover:bg-slate-50 -mx-2 px-2 py-1.5 rounded transition-colors">
          <TaskProgressBar
            subtasks={task.subtasks || []}
            taskCurrentProgress={task.current_progress_percent || 0}
            taskStatus={task.status}
          />
        </div>
      </div>
    </li>
  );

  return (
    <div className="space-y-6">
      {overdueTasks.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-slate-900 mb-2 uppercase tracking-wide">
            {t("today_tasks_overdue")}
          </h2>
          <ul className="space-y-2">{overdueTasks.map(renderTask)}</ul>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold text-slate-900 mb-2 uppercase tracking-wide">
          {t("today_tasks_due_today")}
        </h2>
        {dueTodayTasks.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2">{t("today_tasks_no_due_today")}</p>
        ) : (
          <ul className="space-y-2">{dueTodayTasks.map(renderTask)}</ul>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-900 mb-2 uppercase tracking-wide">
          {t("today_tasks_upcoming")}
        </h2>
        {upcomingTasks.length === 0 ? (
          <p className="text-xs text-slate-400 italic py-2">{t("today_tasks_no_upcoming")}</p>
        ) : (
          <ul className="space-y-2">{upcomingTasks.map(renderTask)}</ul>
        )}
      </section>
    </div>
  );
} 