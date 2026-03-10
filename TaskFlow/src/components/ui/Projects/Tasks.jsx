import React, { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Loader2, ChevronDown, ChevronUp, Plus, Edit3, Trash2, Calendar, User, CheckCircle2, Clock, AlertCircle, FileText } from "lucide-react";
import InlineAddTaskRow from "./AddTaskRow";
import InlineEditTaskRow from "./EditTaskRow";
import InlineDeleteTaskRow from "./DeleteTaskRow";
import InlineAddSubtaskRow from "./AddSubtaskRow";
import InlineEditSubtaskRow from "./EditSubtaskRow";
import InlineDeleteSubtaskRow from "./DeleteSubtaskRow";
import { useNavigate } from "react-router-dom";
import TaskFileManager from "./TaskFileManager";
import CircularProgress from "./CircularProgress";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Status badge component
const StatusBadge = ({ status }) => {
  const getStatusConfig = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return { icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-800 border-emerald-200', iconColor: 'text-emerald-600' };
      case 'in progress':
      case 'in_progress':
        return { icon: Clock, color: 'bg-blue-100 text-blue-800 border-blue-200', iconColor: 'text-blue-600' };
      case 'pending':
        return { icon: AlertCircle, color: 'bg-amber-100 text-amber-800 border-amber-200', iconColor: 'text-amber-600' };
      default:
        return { icon: Clock, color: 'bg-gray-100 text-gray-800 border-gray-200', iconColor: 'text-gray-600' };
    }
  };

  const { icon: Icon, color, iconColor } = getStatusConfig(status);
  
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${color}`}>
      <Icon className={`h-3.5 w-3.5 ${iconColor}`} />
      {status || 'Unknown'}
    </span>
  );
};

export default function TasksWithSubtasks({ projectId, teamId }) {
  const navigate = useNavigate();
  const { authHeaders } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expandedTaskIds, setExpandedTaskIds] = useState([]);
  const [addingTask, setAddingTask] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [deletingTaskId, setDeletingTaskId] = useState(null);
  const [addingSubtaskTaskId, setAddingSubtaskTaskId] = useState(null);
  const [editingSubtaskId, setEditingSubtaskId] = useState(null);
  const [deletingSubtaskId, setDeletingSubtaskId] = useState(null);
  const [users, setUsers] = useState([]);
  const [taskTemplates, setTaskTemplates] = useState([]);

  // Fetch tasks - EXACT same logic
  useEffect(() => {
    if (!projectId || !teamId) return;
    setLoading(true);
    setError(null);

    fetch(`${BASE_URL}/tasks.php?project_id=${projectId}&team_id=${teamId}`, { headers: authHeaders })
      .then((res) => res.json())
      .then((data) => setTasks(data.tasks || []))
      .catch(() => setError("Failed to fetch tasks"))
      .finally(() => setLoading(false));
  }, [projectId, teamId, authHeaders]);

  // Fetch users - EXACT same logic
// Fetch users assigned to current team
useEffect(() => {
  if (!teamId) return;

  fetch(`${BASE_URL}/get_users_per_team.php?team_id=${teamId}`)
    .then((res) => res.json())
    .then((data) => {
      if (data.success) {
        // Filter users for this team
        const teamUsers = data.user_teams
          .filter((u) => u.team_id === teamId)
          .map((u) => ({
            id: u.user_id,
            username: u.username,
            is_admin: u.is_leader === "1", // optional, mark leaders/admins
          }));
        setUsers(teamUsers);
      }
    })
    .catch(console.error);
}, [teamId, authHeaders]);


  // Fetch task templates - EXACT same logic
  useEffect(() => {
    fetch(`${BASE_URL}/get_task_templates.php`)
      .then((res) => res.json())
      .then((data) => setTaskTemplates(data.templates || []))
      .catch(console.error);
  }, []);

  const toggleExpand = (taskId) => {
    setExpandedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  // ----------------------
  // Task handlers - EXACT same logic
  // ----------------------
  const handleTaskAdded = (newTask) => {
    setTasks((prev) => [newTask, ...prev]);
    setAddingTask(false);
  };
  const handleTaskUpdated = (updatedTask) => {
    setTasks((prev) => prev.map((t) => (t.id === updatedTask.id ? updatedTask : t)));
    setEditingTaskId(null);
  };
  const handleTaskDeleted = (taskId) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    setDeletingTaskId(null);
  };

  // ----------------------
  // Subtask handlers - EXACT same logic
  // ----------------------
  const handleSubtaskAdded = (taskId, newSubtask) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, newSubtask] } : t))
    );
    setAddingSubtaskTaskId(null);
  };
  const handleSubtaskUpdated = (updatedSubtask) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === updatedSubtask.task_id
          ? {
              ...t,
              subtasks: t.subtasks.map((s) => (s.id === updatedSubtask.id ? updatedSubtask : s)),
            }
          : t
      )
    );
    setEditingSubtaskId(null);
  };
  const handleSubtaskDeleted = (subtaskId, taskId) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: t.subtasks.filter((s) => s.id !== subtaskId) }
          : t
      )
    );
    setDeletingSubtaskId(null);
  };

  if (!projectId || !teamId) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4">
        <div className="text-center">
          <div className="mx-auto h-16 w-16 text-gray-300 mb-4">
            <Calendar className="h-full w-full" />
          </div>
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Select a project and team</h3>
          <p className="text-gray-500">Choose from the options above to view tasks</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tasks</h1>
          <p className="mt-1 text-sm text-gray-600">Manage your project tasks and subtasks</p>
        </div>
        <button
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors shadow-sm"
          onClick={() => setAddingTask((prev) => !prev)}
        >
          <Plus className="h-4 w-4" />
          Add Task
        </button>
      </div>

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3 text-gray-600">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            <span className="text-sm font-medium">Loading tasks...</span>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600" />
            <p className="text-red-800 text-sm font-medium">{error}</p>
          </div>
        </div>
      )}

      {/* Tasks table */}
      <div className="bg-white shadow-sm border border-gray-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
  <tr>
    {/* Arrow column */}
    <th className="px-2 py-4"></th>

    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
      Assigned To
    </th>
    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
      Task
    </th>
    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
      Description
    </th>
    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
      Status
    </th>
    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
      Due Date
    </th>
    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
      Files
    </th>
    <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
  Progress
</th>

    <th className="px-6 py-4 text-right text-xs font-semibold text-gray-700 uppercase tracking-wider">
      Actions
    </th>
  </tr>
</thead>


            <tbody className="bg-white divide-y divide-gray-100">
  {/* Inline add task row */}
  {addingTask && (
    <InlineAddTaskRow 
      projectId={projectId} 
      teamId={teamId} 
      users={users} 
      onTaskAdded={handleTaskAdded} 
    />
  )}

  {tasks.map((task) => {
    const isExpanded = expandedTaskIds.includes(task.id);

    // Ensure subtasks is always an array
    const subtasks = task.subtasks || [];

    // Edit / Delete Task
    if (editingTaskId === task.id)
      return (
        <InlineEditTaskRow
          key={task.id}
          task={task}
          users={users}
          taskTemplates={taskTemplates}
          authHeaders={authHeaders}
          onTaskUpdated={handleTaskUpdated}
          onCancel={() => setEditingTaskId(null)}
        />
      );
    if (deletingTaskId === task.id)
      return (
        <InlineDeleteTaskRow
          key={task.id}
          task={task}
          authHeaders={authHeaders}
          onDeleted={handleTaskDeleted}
          onCancel={() => setDeletingTaskId(null)}
        />
      );

    // Function to handle add subtask click
    const handleAddSubtaskClick = (taskId) => {
      setAddingSubtaskTaskId(taskId);
      if (!expandedTaskIds.includes(taskId)) toggleExpand(taskId);
    };

    return (
      <React.Fragment key={task.id}>
          <tr className="hover:bg-gray-50 transition-colors">
    {/* Arrow toggle column */}
    <td className="px-2 py-4">
      <button
        onClick={() => toggleExpand(task.id)}
        className="p-1 hover:bg-gray-200 rounded-md transition-colors"
      >
        {isExpanded ? (
          <ChevronUp className="h-4 w-4 text-gray-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-gray-400" />
        )}
      </button>
    </td>

    {/* Assigned To */}
    <td className="px-6 py-4 text-sm text-gray-600">{task.assigned_to_username || "Unassigned"}</td>

    {/* Task Name */}
    <td className="px-6 py-4">
      <div className="font-medium text-gray-900">{task.template_name}</div>
    </td>

    {/* Description */}
    <td className="px-6 py-4 text-sm text-gray-600 max-w-xs">{task.description}</td>

    {/* Status */}
    <td className="px-6 py-4">
      <StatusBadge status={task.status} />
    </td>

    {/* Due Date */}
    <td className="px-6 py-4 text-sm text-gray-600">{task.due_date || "N/A"}</td>

    {/* Files */}
    <td className="px-6 py-4">
      <TaskFileManager taskId={task.id} />
    </td>
    {/* Progress */}
<td className="px-6 py-4">
  {task.current_progress_percent !== null ? (
    <CircularProgress percent={task.current_progress_percent} size={50} />
  ) : (
    "N/A"
  )}
</td>


    {/* Actions */}
    <td className="px-6 py-4 text-right">
      <div className="flex items-center justify-end gap-2">
        <button
          className="p-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded-md transition-colors"
          onClick={() => setEditingTaskId(task.id)}
        >
          <Edit3 className="h-4 w-4" />
        </button>
        <button
          className="p-2 text-red-600 hover:text-red-900 hover:bg-red-50 rounded-md transition-colors"
          onClick={() => setDeletingTaskId(task.id)}
        >
          <Trash2 className="h-4 w-4" />
        </button>
        {(teamId === 9 || teamId === 10) && (
          <button
            className="p-2 text-purple-600 hover:text-purple-900 hover:bg-purple-50 rounded-md transition-colors"
            title="Risk Assessment"
            onClick={() =>
              navigate(`/safety/risk-assessment`, { state: { ...task } })
            }
          >
            <FileText className="h-4 w-4" />
          </button>
)}
            </div>
          </td>
        </tr>

        {/* Subtasks */}
        {isExpanded && (
          <>
            {subtasks.map((sub) =>
  deletingSubtaskId === sub.id ? (
    <InlineDeleteSubtaskRow
      key={sub.id}
      subtask={sub}
      authHeaders={authHeaders}
      onDeleted={() => handleSubtaskDeleted(sub.id, task.id)}
      onCancel={() => setDeletingSubtaskId(null)}
    />
  ) : editingSubtaskId === sub.id ? (
    <InlineEditSubtaskRow
      key={sub.id}
      subtask={sub}
      users={users}
      onSubtaskUpdated={handleSubtaskUpdated}
      onCancel={() => setEditingSubtaskId(null)}
    />
  ) : (
    <tr
      key={sub.id}
      className="bg-gray-50/80 hover:bg-gray-100 transition-colors border-l-4 border-blue-200"
    >
      <td className="px-6 py-3 pl-16">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 bg-gray-400 rounded-full"></div>
          <span className="font-medium text-gray-800">{sub.title}</span>
        </div>
      </td>
      <td className="px-6 py-3 text-sm text-gray-600 truncate">{sub.description}</td>
      <td className="px-6 py-3"><StatusBadge status={sub.status} /></td>
      <td className="px-6 py-3 text-sm text-gray-600">{sub.due_date || "N/A"}</td>
      <td className="px-6 py-3 text-sm text-gray-600">{sub.assigned_to_username || "Unassigned"}</td>
          {/* Progress */}
<td className="px-6 py-4">
  {task.current_progress_percent !== null ? (
    <CircularProgress percent={sub.current_progress_percent} size={50} />
  ) : (
    "N/A"
  )}
</td>
      <td className="px-6 py-3 text-right">
        <div className="flex items-center justify-end gap-2">
          <button
            className="p-2 text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded-md transition-colors"
            onClick={() => setEditingSubtaskId(sub.id)}
          >
            <Edit3 className="h-4 w-4" />
          </button>
          <button
            className="p-2 text-red-600 hover:text-red-900 hover:bg-red-50 rounded-md transition-colors"
            onClick={() => setDeletingSubtaskId(sub.id)}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </td>
    </tr>
  )
)}


            {/* Add Subtask row */}
            {addingSubtaskTaskId === task.id ? (
              <InlineAddSubtaskRow
                taskId={task.id}
                taskAssignedUserId={task.assigned_to_user_id}
                onSubtaskAdded={(sub) => handleSubtaskAdded(task.id, sub)}
              />
            ) : (
              <tr className="bg-gray-50/50">
                <td colSpan={6} className="px-6 py-3 pl-16">
                  <button
                    onClick={() => handleAddSubtaskClick(task.id)}
                    className="inline-flex items-center gap-2 text-green-600 hover:text-green-800"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Subtask
                  </button>
                </td>
              </tr>
            )}
          </>
        )}
      </React.Fragment>
    );
  })}
</tbody>

          </table>
        </div>

        {/* Empty state */}
        {!loading && !error && tasks.length === 0 && !addingTask && (
          <div className="text-center py-16">
            <CheckCircle2 className="mx-auto h-12 w-12 text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No tasks available</h3>
            <p className="text-gray-500 mb-6">No tasks available for this team in this project.</p>
            <button
              onClick={() => setAddingTask(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Plus className="h-4 w-4" />
              Add First Task
            </button>
          </div>
        )}
      </div>
    </div>
  );
}