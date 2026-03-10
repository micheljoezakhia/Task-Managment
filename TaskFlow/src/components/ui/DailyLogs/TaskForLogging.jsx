import React, { useEffect, useMemo, useState, useContext, useCallback } from "react";
import { AuthContext } from "@/hooks/AuthContext";
import TaskCard from "./TaskCard";
import LogProgressModal from "./LogProgressModal";
import LogsHistoryModal from "./LogHistory";
import { useBookingStatuses } from "@/hooks/useBookingStatuses";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TasksForLogging({
  filterProject,
  filterUser,
  filterDueDate,
  showOnlyMyTasks = false,
  filterTeam,
  filterStatus = [],
  refreshTrigger = 0, // Accept external refresh trigger
}) {
  const { isAdmin, userId, teamIds, username } = useContext(AuthContext);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedLogItem, setSelectedLogItem] = useState(null);

  // Fetch tasks
  const fetchTasks = useCallback(async () => {
    if (isAdmin === null) return;

    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      params.append("is_admin", isAdmin ? "1" : "0");
      if (!isAdmin) {
        params.append("user_id", userId);
        params.append("teamIds", JSON.stringify(teamIds || []));
      }

      const res = await fetch(`${BASE_URL}/tasks_for_logging.php?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data = await res.json();

      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, userId, teamIds]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks, refreshTrigger]); // Re-fetch when refreshTrigger changes

  // Apply filters
  const filteredTasks = useMemo(() => {
    return (tasks || [])
      .filter((task) => {
        const matchProject = filterProject ? task.project_name === filterProject : true;
        const matchUser = filterUser ? task.assigned_to === filterUser : true;
        const matchDueDate = filterDueDate ? task.due_date === filterDueDate : true;
        const matchTeam = filterTeam ? String(task.team_id) === String(filterTeam) : true;

        let matchMyTasks = true;
        if (showOnlyMyTasks) {
          matchMyTasks = task.assigned_to_user_id
            ? String(task.assigned_to_user_id) === String(userId)
            : task.assigned_to === username;
        }

        const matchStatus =
          filterStatus.length > 0 ? filterStatus.includes(task.status) : true;

        return matchProject && matchUser && matchDueDate && matchTeam && matchMyTasks && matchStatus;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [tasks, filterProject, filterUser, filterDueDate, filterTeam, showOnlyMyTasks, userId, username, filterStatus]);

  // ⬇️ Batch booking statuses for the tasks currently shown
  const taskIds = useMemo(
    () => filteredTasks.map((t) => String(t.id)),
    [filteredTasks]
  );
  const bookingStatusesMap = useBookingStatuses(taskIds); // { [taskId]: "Pending" | "Confirmed" | null }

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="bg-white border rounded-lg p-4 shadow-sm">
            <div className="space-y-3">
              <div className="h-4 bg-gray-200 rounded animate-pulse w-3/4"></div>
              <div className="h-3 bg-gray-200 rounded animate-pulse w-1/2"></div>
              <div className="h-3 bg-gray-200 rounded animate-pulse w-full"></div>
              <div className="h-3 bg-gray-200 rounded animate-pulse w-2/3"></div>
              <div className="flex gap-2 mt-4">
                <div className="h-8 bg-gray-200 rounded animate-pulse flex-1"></div>
                <div className="h-8 bg-gray-200 rounded animate-pulse flex-1"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center">
        <p className="text-red-600 font-medium">Error loading tasks</p>
        <p className="text-red-500 text-sm mt-1">{error}</p>
      </div>
    );
  }
  
  if (filteredTasks.length === 0) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
        <p className="text-gray-500 text-lg font-medium">No tasks found</p>
        <p className="text-gray-400 text-sm mt-2">Try adjusting your filters or create a new task</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filteredTasks.map((task) => (
          <TaskCard
            key={task.id}
            task={{
              ...task,
              current_progress: task.current_progress_percent,
            }}
            bookingStatus={bookingStatusesMap[String(task.id)]} 
            onLogProgress={() => setSelectedTask(task)}
            onViewLogs={() => setSelectedLogItem({ task_id: task.id, subtask_id: null })}
            onDelete={fetchTasks}
          />
        ))}
      </div>

      {/* Modals */}
      {selectedTask && (
        <LogProgressModal
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          item={selectedTask}
          userId={userId}
          onSuccess={fetchTasks}
        />
      )}
      {selectedLogItem && (
        <LogsHistoryModal
          isOpen={!!selectedLogItem}
          onClose={() => setSelectedLogItem(null)}
          taskId={selectedLogItem.task_id}
          subtaskId={selectedLogItem.subtask_id}
        />
      )}
    </>
  );
}