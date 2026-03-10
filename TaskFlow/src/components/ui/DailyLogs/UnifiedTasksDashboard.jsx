import React, { useEffect, useMemo, useState, useContext, useCallback } from "react";
import { AuthContext } from "@/hooks/AuthContext";
import TaskCard from "./TaskCard";
import TaskWithSubtasksCard from "./TaskWithSubtaskCard";
import LogProgressModal from "./LogProgressModal";
import LogsHistoryModal from "./LogHistory";
import ProjectInfoModal from "./ProjectInfoModal";
import { Button } from "@/components/ui/shadcn_components/button";
import { Grid as GridIcon, List } from "lucide-react";
import TaskListRow from "./TaskListRow";
import { useProductLinks } from "@/hooks/useProductLinks";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function UnifiedTasksDashboard({
  filterProjectId,
  filterUserId,
  filterTeamId,
  filterProject,
  filterUser,
  filterTeam,
  filterDueDate,
  showOnlyMyTasks = false,
  filterStatus = ["Not Started", "In Progress"],
  onLoadingChange, 
}) {
  const { isAdmin, userId, teamIds, username } = useContext(AuthContext);

  const [tasksWithoutSubtasks, setTasksWithoutSubtasks] = useState([]);
  const [tasksWithSubtasks, setTasksWithSubtasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedLogItem, setSelectedLogItem] = useState(null);
  const [viewMode, setViewMode] = useState("grid");
  const [expandedTasks, setExpandedTasks] = useState({});

  // ⭐ PAGINATION STATE (simpler than virtualization for now)
  const [currentPage, setCurrentPage] = useState(1);
  const TASKS_PER_PAGE = 50;

  // ==========================================
  // ⚡ OPTIMIZATION 1: Fetch tasks
  // ==========================================
  const fetchTasks = useCallback(async () => {
    if (isAdmin === null) return;
    setLoading(true);
    setError(null);
    
    onLoadingChange?.(true);

    try {
      const params = new URLSearchParams();
      params.append("is_admin", isAdmin ? "1" : "0");
      if (!isAdmin) {
        params.append("user_id", userId);
        params.append("teamIds", JSON.stringify(teamIds || []));
      }

      const [resNoSubtasks, resWithSubtasks] = await Promise.all([
        fetch(`${BASE_URL}/tasks_for_logging.php?${params}`),
        fetch(`${BASE_URL}/tasks_with_subtasks.php?${params}`),
      ]);

      if (!resNoSubtasks.ok) throw new Error(`HTTP ${resNoSubtasks.status}`);
      if (!resWithSubtasks.ok) throw new Error(`HTTP ${resWithSubtasks.status}`);

      const dataNoSubtasks = await resNoSubtasks.json();
      const dataWithSubtasks = await resWithSubtasks.json();

      setTasksWithoutSubtasks(Array.isArray(dataNoSubtasks.tasks) ? dataNoSubtasks.tasks : []);
      setTasksWithSubtasks(Array.isArray(dataWithSubtasks.tasks) ? dataWithSubtasks.tasks : []);
    } catch (err) {
      setError(err.message || "Failed to fetch tasks");
    } finally {
      setLoading(false);
      onLoadingChange?.(false);
    }
  }, [isAdmin, userId, teamIds, onLoadingChange]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const mergedTasks = useMemo(() => 
    [...tasksWithoutSubtasks, ...tasksWithSubtasks], 
    [tasksWithoutSubtasks, tasksWithSubtasks]
  );

  // ==========================================
  // ⚡ OPTIMIZATION 2: Filter tasks (client-side)
  // ==========================================
  const effectiveProjectId = filterProjectId ? String(filterProjectId) : "";
  const effectiveTeamId = filterTeamId ? String(filterTeamId) : filterTeam ? String(filterTeam) : "";
  const effectiveUserId = filterUserId ? String(filterUserId) : "";

  const filteredTasks = useMemo(() => {
    const result = mergedTasks
      .filter((task) => {
        const taskProjectId = task.project_id ?? task.projectId ?? task.projectID ?? task.project ?? null;
        const matchProject = effectiveProjectId
          ? String(taskProjectId ?? "") === effectiveProjectId
          : filterProject
            ? task.project_name === filterProject
            : true;

        const matchTeam = effectiveTeamId
          ? String(task.team_id ?? "") === effectiveTeamId
          : true;

        const taskAssignedUserId = task.assigned_to_user_id ?? task.assigned_user_id ?? null;
        const matchUser = effectiveUserId
          ? String(taskAssignedUserId ?? "") === effectiveUserId
          : filterUser
            ? task.assigned_to === filterUser
            : true;

        const matchDueDate = filterDueDate ? task.due_date === filterDueDate : true;

        let matchMyTasks = true;
        if (showOnlyMyTasks) {
          matchMyTasks = task.assigned_to_user_id
            ? String(task.assigned_to_user_id) === String(userId)
            : task.assigned_to === username;
        }

        const matchStatus = filterStatus.length > 0 ? filterStatus.includes(task.status) : true;

        return matchProject && matchUser && matchDueDate && matchTeam && matchMyTasks && matchStatus;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    
    return result;
  }, [
    mergedTasks,
    effectiveProjectId,
    effectiveTeamId,
    effectiveUserId,
    filterProject,
    filterUser,
    filterDueDate,
    showOnlyMyTasks,
    userId,
    username,
    filterStatus
  ]);

  // ⭐ PAGINATION: Get current page tasks
  const paginatedTasks = useMemo(() => {
    const startIndex = (currentPage - 1) * TASKS_PER_PAGE;
    const endIndex = startIndex + TASKS_PER_PAGE;
    return filteredTasks.slice(startIndex, endIndex);
  }, [filteredTasks, currentPage]);

  const totalPages = Math.ceil(filteredTasks.length / TASKS_PER_PAGE);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [showOnlyMyTasks, filterProjectId, filterTeamId, filterUserId, filterDueDate, filterStatus]);

  // ==========================================
  // ⚡ OPTIMIZATION 3: Batch-fetch product links for current page only
  // ==========================================
  const afterSalesTaskIds = useMemo(() => {
    return paginatedTasks
      .filter(task => task.is_after_sales)
      .map(task => task.id);
  }, [paginatedTasks]);

  const { linksMap } = useProductLinks(
    afterSalesTaskIds,
    {},
    afterSalesTaskIds.length > 0
  );

  // ==========================================
  // Modal handlers (Memoized for performance)
  // ==========================================
  const openLogModal = useCallback((task) => setSelectedTask(task), []);
  const openLogsHistory = useCallback((task) => setSelectedLogItem({ task_id: task.id, subtask_id: null }), []);
  const toggleExpand = useCallback((taskId) => setExpandedTasks((prev) => ({ ...prev, [taskId]: !prev[taskId] })), []);

  // ==========================================
  // Loading states
  // ==========================================
  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex justify-end mb-4 gap-2">
          <div className="h-9 w-20 bg-gray-200 rounded animate-pulse"></div>
          <div className="h-9 w-20 bg-gray-200 rounded animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
        <p className="text-gray-500 text-lg font-medium">No tasks found</p>
        <p className="text-gray-400 text-sm mt-2">Try adjusting your filters or create a new task</p>
      </div>
    );
  }

  return (
    <div className="h-full">
      {/* View Mode Toggle + Stats + Pagination */}
      <div className="flex justify-between items-center mb-4 flex-wrap gap-2">
        <div className="text-sm text-gray-600">
          Showing <span className="font-semibold">{((currentPage - 1) * TASKS_PER_PAGE) + 1}-{Math.min(currentPage * TASKS_PER_PAGE, filteredTasks.length)}</span> of <span className="font-semibold">{filteredTasks.length}</span> tasks
        </div>
        <div className="flex gap-2 items-center">
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex gap-1 items-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                ← Prev
              </Button>
              <span className="text-sm px-2">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
              >
                Next →
              </Button>
            </div>
          )}
          
          {/* View Toggle */}
          <div className="flex gap-2">
            <Button
              variant={viewMode === "grid" ? "default" : "outline"}
              size="sm"
              className="flex items-center gap-1"
              onClick={() => setViewMode("grid")}
            >
              <GridIcon className="w-4 h-4" /> Grid
            </Button>
            <Button
              variant={viewMode === "list" ? "default" : "outline"}
              size="sm"
              className="flex items-center gap-1"
              onClick={() => setViewMode("list")}
            >
              <List className="w-4 h-4" /> List
            </Button>
          </div>
        </div>
      </div>

      {/* ⭐ PAGINATED Grid Mode - Simple and Fast */}
      {viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {paginatedTasks.map((task) =>
            task.subtasks ? (
              <TaskWithSubtasksCard
                key={`with-${task.id}`}
                task={task}
                onLogProgress={openLogModal}
                onViewLogs={openLogsHistory}
              />
            ) : (
              <TaskCard
                key={task.id}
                task={task}
                productLinks={linksMap[task.id] || []}
                onLogProgress={() => openLogModal(task)}
                onViewLogs={() => openLogsHistory(task)}
                onDelete={fetchTasks}
              />
            )
          )}
        </div>
      ) : (
        /* List Mode */
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-gray-50 border-b">
                <tr>
                  {["Task", "Project", "Assigned To", "Start", "Due", "Actions"].map((header) => (
                    <th
                      key={header}
                      className="px-3 py-2 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedTasks.map((task) => (
                  <TaskListRow
                    key={task.id}
                    task={task}
                    productLinks={linksMap[task.id] || []}
                    bookingStatus={undefined}
                    expanded={!!expandedTasks[task.id]}
                    onToggleExpand={toggleExpand}
                    onLogProgress={(t) => openLogModal(t)}
                    onViewLogs={(t) => openLogsHistory(t)}
                    onDelete={fetchTasks}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Controls (Bottom) */}
      {totalPages > 1 && (
        <div className="flex justify-center mt-6 gap-2">
          <Button
            variant="outline"
            onClick={() => setCurrentPage(1)}
            disabled={currentPage === 1}
          >
            First
          </Button>
          <Button
            variant="outline"
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
          >
            ← Previous
          </Button>
          <div className="flex items-center px-4 text-sm">
            Page {currentPage} of {totalPages}
          </div>
          <Button
            variant="outline"
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
          >
            Next →
          </Button>
          <Button
            variant="outline"
            onClick={() => setCurrentPage(totalPages)}
            disabled={currentPage === totalPages}
          >
            Last
          </Button>
        </div>
      )}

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
      {selectedTask?.projectId && (
        <ProjectInfoModal
          open={!!selectedTask.projectId}
          onOpenChange={() => setSelectedTask(null)}
          projectId={selectedTask.projectId}
        />
      )}
    </div>
  );
}