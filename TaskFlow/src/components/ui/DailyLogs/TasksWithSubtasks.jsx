import React, { useEffect, useState, useContext } from "react";
import { AuthContext } from "@/hooks/AuthContext";
import LogProgressModal from "./LogProgressModal";
import LogsHistoryModal from "./LogHistory";
import TaskWithSubtasksCard from "./TaskWithSubtaskCard";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TasksWithSubtasks({
  filterProject,
  filterUser,
  filterDueDate,
  showOnlyMyTasks = false,
  filterTeam,
  filterStatus,
  refreshTrigger = 0, // Accept external refresh trigger
}) {
  const { isAdmin, userId, teamIds, username } = useContext(AuthContext);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedItem, setSelectedItem] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLogsModalOpen, setIsLogsModalOpen] = useState(false);
  const [selectedLogItem, setSelectedLogItem] = useState(null);

  const fetchTasks = () => {
    if (isAdmin === null) return;

    const params = new URLSearchParams();
    params.append("is_admin", isAdmin ? "1" : "0");
    if (!isAdmin) {
      params.append("user_id", userId);
      params.append("teamIds", JSON.stringify(teamIds || []));
    }

    const url = `${BASE_URL}/tasks_with_subtasks.php?${params.toString()}`;
    setLoading(true);

    fetch(url)
      .then(res => res.ok ? res.json() : Promise.reject(`HTTP ${res.status}`))
      .then(data => setTasks(Array.isArray(data.tasks) ? data.tasks : []))
      .catch(err => setError(err))
      .finally(() => setLoading(false));
  };

  useEffect(() => { 
    fetchTasks(); 
  }, [isAdmin, userId, teamIds, refreshTrigger]); // Re-fetch when refreshTrigger changes

  const filteredTasks = tasks
    .filter(task => {
      const matchProject = filterProject ? task.project_name === filterProject : true;
      const matchUser = filterUser ? task.assigned_to === filterUser : true;
      const matchDueDate = filterDueDate ? task.due_date === filterDueDate : true;
      const matchTeam = filterTeam ? String(task.team_id) === String(filterTeam) : true;

      let matchMyTasks = true;
      if (showOnlyMyTasks) {
        if (task.assigned_to && !isNaN(task.assigned_to)) matchMyTasks = String(task.assigned_to) === String(userId);
        else if (task.assigned_to) matchMyTasks = task.assigned_to === username;
      }

      const matchStatus = filterStatus.length > 0 ? filterStatus.includes(task.status) : true;
      return matchProject && matchUser && matchDueDate && matchTeam && matchMyTasks && matchStatus;
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const openLogModal = (item) => { setSelectedItem(item); setIsModalOpen(true); };
  const handleViewLogs = (item) => { setSelectedLogItem(item); setIsLogsModalOpen(true); };

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="bg-white border rounded-lg p-4 shadow-sm">
            <div className="space-y-3">
              <div className="h-4 bg-gray-200 rounded animate-pulse w-3/4"></div>
              <div className="h-3 bg-gray-200 rounded animate-pulse w-1/2"></div>
              <div className="space-y-2 mt-4">
                <div className="h-3 bg-gray-100 rounded animate-pulse w-full"></div>
                <div className="h-3 bg-gray-100 rounded animate-pulse w-5/6"></div>
                <div className="h-3 bg-gray-100 rounded animate-pulse w-4/5"></div>
              </div>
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
  
  if (!filteredTasks.length) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
        <p className="text-gray-500 text-lg font-medium">No tasks with subtasks found</p>
        <p className="text-gray-400 text-sm mt-2">Try adjusting your filters or create a new task</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {filteredTasks.map(task => (
        <TaskWithSubtasksCard
          key={task.id}
          task={task}
          onLogProgress={openLogModal}
          onViewLogs={handleViewLogs}
        />
      ))}

      <LogProgressModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        item={selectedItem}
        userId={userId}
        onSuccess={fetchTasks}
      />
      <LogsHistoryModal
        isOpen={isLogsModalOpen}
        onClose={() => setIsLogsModalOpen(false)}
        taskId={selectedLogItem?.task_id}
        subtaskId={selectedLogItem?.subtask_id}
      />
    </div>
  );
}