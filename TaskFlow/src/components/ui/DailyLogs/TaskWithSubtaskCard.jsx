import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "../shadcn_components/card";
import { Badge } from "../shadcn_components/badge";
import { Button } from "../shadcn_components/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChevronDown, ChevronUp, PlusCircle, Trash2, FileText } from "lucide-react";
import ProjectInfoModal from "./ProjectInfoModal";
import AddSubtaskModal from "./AddSubtaskModal";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TaskWithSubtasksCard({ task, onLogProgress, onViewLogs, onDelete }) {
  const [showProjectInfo, setShowProjectInfo] = useState(false);
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [showSubtaskModal, setShowSubtaskModal] = useState(false);
  const [subtasks, setSubtasks] = useState(task.subtasks || []);
  
  const [deleteTaskDialogOpen, setDeleteTaskDialogOpen] = useState(false);
  const [deleteSubtaskDialogOpen, setDeleteSubtaskDialogOpen] = useState(false);
  const [subtaskToDelete, setSubtaskToDelete] = useState(null);

  const { authHeaders } = useAuth();
  const navigate = useNavigate();

  // Handle adding new subtasks
  const handleSubtaskAdded = (newSubtask) => {
    setSubtasks(prev => [...prev, newSubtask]);
    setShowSubtaskModal(false);
  };

  // Delete the main task
  const handleDeleteTask = async () => {
    try {
      const res = await fetch(`${BASE_URL}/delete_task.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ task_id: task.id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to delete");

      toast.success("Task deleted successfully!");
      if (onDelete) onDelete(task.id); // Notify parent to remove the task
    } catch (err) {
      console.error(err);
      toast.error("Error deleting task: " + err.message);
    }
  };

  // Delete a subtask
  const handleDeleteSubtask = async () => {
    if (!subtaskToDelete) return;

    try {
      const res = await fetch(`${BASE_URL}/delete_subtask.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ subtask_id: subtaskToDelete }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to delete");

      toast.success("Subtask deleted successfully!");
      setSubtasks(prev => prev.filter(st => st.id !== subtaskToDelete));
      setSubtaskToDelete(null);
    } catch (err) {
      console.error(err);
      toast.error("Error deleting subtask: " + err.message);
    }
  };

  return (
    <>
      <Card className="relative rounded-xl shadow-md hover:shadow-lg transition p-4 sm:p-5 md:p-6 max-w-md w-full flex flex-col">
        {/* Delete button for main task */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-2 right-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-full"
          onClick={() => setDeleteTaskDialogOpen(true)}
          title="Delete Task"
        >
          <Trash2 className="w-4 h-4" />
        </Button>

        <CardHeader className="pb-2">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg sm:text-xl font-semibold tracking-tight break-words">
                  {task.template_name || "Untitled Task"}
                </CardTitle>
              </div>

              {task.description && (
                <p className="text-xs sm:text-sm text-muted-foreground break-words">
                  {task.description}
                </p>
              )}

              {task.project_name && (
                <button
                  className="text-[10px] sm:text-xs text-blue-600 hover:text-blue-700 font-medium mt-1 transition-colors inline-flex items-center gap-1 group"
                  onClick={() => setShowProjectInfo(true)}
                >
                  {task.project_name}
                </button>
              )}
              {task.team_name && (
                <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">
                  Team: <span className="font-medium">{task.team_name}</span>
                </p>
              )}

              {task.assigned_to && (
                <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">
                  Assigned to: <span className="font-medium">{task.assigned_to}</span>
                </p>
              )}
              {task.created_by_name && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Created by:{" "}
                  <span className="font-medium text-foreground">
                    {task.created_by_name}
                  </span>
                </p>
              )}
            </div>

            <Badge
              variant={task.status === "Completed" ? "success" : "secondary"}
              className="text-xs sm:text-sm py-0.5 px-2 rounded-full self-start sm:self-center"
            >
              {task.status}
            </Badge>
          </div>

          {task.avg_progress !== undefined && (
            <div className="mt-3 flex flex-col items-center w-full">
              <div className="w-11/12 sm:w-3/4 bg-gray-300 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-blue-500 h-2 rounded-l-full transition-all duration-300 shadow-inner"
                  style={{ width: `${task.avg_progress ?? 0}%` }}
                />
              </div>
              <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                {task.avg_progress ?? 0}% complete
              </p>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-3 mt-3">
          {/* Dates */}
          <div className="flex flex-col sm:flex-row justify-between text-[10px] sm:text-xs text-muted-foreground gap-1 sm:gap-0">
            <span>
              Due: <span className="font-medium">{task.due_date || "N/A"}</span>
            </span>
          </div>

          {/* Subtasks */}
          {subtasks?.length > 0 && (
            <div className="space-y-2 mt-2">
              <button
                className="flex items-center justify-between w-full text-sm font-semibold text-gray-700 hover:text-blue-600 transition"
                onClick={() => setShowSubtasks(!showSubtasks)}
              >
                <span>Subtasks ({subtasks.length})</span>
                {showSubtasks ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showSubtasks && (
                <div className="space-y-3 mt-2 transition-all duration-300 ease-in-out">
                  {subtasks.map((subtask) => (
                    <Card key={subtask.id} className="relative rounded-lg shadow-sm hover:shadow-md transition p-3 sm:p-4 bg-gray-50 border">
                      {/* Delete button for subtask */}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-2 right-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-full"
                        onClick={() => {
                          setSubtaskToDelete(subtask.id);
                          setDeleteSubtaskDialogOpen(true);
                        }}
                        title="Delete Subtask"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>

                      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 mb-2">
                        <div className="flex-1 space-y-1">
                          <h4 className="text-sm sm:text-base font-semibold tracking-tight break-words">
                            {subtask.title}
                          </h4>
                          {subtask.assigned_to && (
                            <p className="text-[10px] sm:text-xs text-muted-foreground">
                              Assigned to: <span className="font-medium">{subtask.assigned_to}</span>
                            </p>
                          )}
                        </div>

                        <Badge
                          variant={subtask.status === "Completed" ? "success" : "secondary"}
                          className="text-xs py-0.5 px-2 rounded-full self-start sm:self-center"
                        >
                          {subtask.status}
                        </Badge>
                      </div>

                      {subtask.current_progress_percent !== undefined && (
                        <div className="mb-3 flex flex-col items-center w-full">
                          <div className="w-11/12 sm:w-3/4 bg-gray-300 rounded-full h-1.5 overflow-hidden">
                            <div
                              className="bg-green-500 h-1.5 rounded-l-full transition-all duration-300 shadow-inner"
                              style={{ width: `${subtask.current_progress_percent ?? 0}%` }}
                            />
                          </div>
                          <p className="text-[10px] sm:text-xs text-gray-500 mt-1">
                            {subtask.current_progress_percent ?? 0}% complete
                          </p>
                        </div>
                      )}

                      <div className="text-[10px] sm:text-xs text-muted-foreground mb-3">
                        <span>Due: <span className="font-medium">{subtask.due_date || "N/A"}</span></span>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:space-x-2 gap-2">
                        <Button
                          className="flex-1 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold shadow-sm hover:shadow-md transition"
                          onClick={() =>
                            onLogProgress({
                              subtask_id: subtask.id,
                              subtask_title: subtask.title,
                              task_id: task.id,
                              task_title: task.template_name || task.title,
                              current_progress_percent: subtask.current_progress_percent,
                            })
                          }
                        >
                          Log Progress
                        </Button>

                        <Button
                          variant="outline"
                          className="flex-1 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold border-gray-400"
                          onClick={() => onViewLogs({ task_id: task.id, subtask_id: subtask.id })}
                        >
                          View Logs
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ⭐ NEW: Risk Assessment Button (only for teams 9 & 10) */}
          {(task.team_id === 9 || task.team_id === 10) && (
            <Button
              variant="outline"
              className="mt-2 w-full gap-2"
              onClick={() => navigate("/safety/risk-assessment", { state: task })}
            >
              <FileText className="h-4 w-4" />
              Risk Assessment
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowSubtaskModal(true)}
            title="Add Subtask"
            className="text-muted-foreground hover:text-foreground"
          >
            <PlusCircle className="h-5 w-5" />
          </Button>
        </CardContent>
      </Card>

      {/* Delete Task Confirmation Dialog */}
      <AlertDialog open={deleteTaskDialogOpen} onOpenChange={setDeleteTaskDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this task and all related data? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteTask}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Subtask Confirmation Dialog */}
      <AlertDialog open={deleteSubtaskDialogOpen} onOpenChange={setDeleteSubtaskDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Subtask</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this subtask? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setSubtaskToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteSubtask}
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Project Info Modal */}
      <ProjectInfoModal open={showProjectInfo} onOpenChange={setShowProjectInfo} projectId={task.project_id} />

      {/* Add Subtask Modal */}
      {showSubtaskModal && (
        <AddSubtaskModal
          open={showSubtaskModal}
          onClose={() => setShowSubtaskModal(false)}
          task={{
            id: task.id,
            project_id: task.project_id,
            assigned_to_user_id: task.assigned_to_user_id,
          }}
          onSubtaskAdded={handleSubtaskAdded}
        />
      )}
    </>
  );
}