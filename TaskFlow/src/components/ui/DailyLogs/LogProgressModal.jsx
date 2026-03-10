import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../shadcn_components/dialog";
import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import { Label } from "../shadcn_components/label";
import TaskFileManager from "../Projects/TaskFileManager";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function LogProgressModal({ isOpen, onClose, item, userId, onSuccess }) {
  const [progress, setProgress] = useState("");
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(false);

  if (!item) return null;

  const currentProgress = item?.current_progress_percent || 0;

  // ✅ FIX: For tasks only - get the task ID
  // This works whether item.task_id or item.id is set
  const taskId = item.task_id || item.id;

  const handleSubmit = async (e) => {
    e.preventDefault();

    const progressValue = progress === "" ? currentProgress : Number(progress);

    if (progressValue < 0 || progressValue > 100) {
      toast.error("Progress must be between 0 and 100");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("user_id", userId);
      formData.append("progress_percent", progressValue);
      formData.append("comment", comment || "");

      // ✅ SIMPLIFIED: Only handle tasks for now
      if (item.subtask_id) {
        // For subtasks, use the parent task_id if available
        formData.append("task_id", item.task_id);
        formData.append("subtask_id", item.subtask_id);
      } else {
        // For regular tasks
        formData.append("task_id", taskId);
      }

      const res = await fetch(`${BASE_URL}/daily_log_submit.php`, {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Unknown error");

      toast.success("Progress logged successfully!");
      if (onSuccess) onSuccess(data);
      onClose();
    } catch (err) {
      console.error(err);
      toast.error("Failed to submit progress: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg rounded-2xl p-6 space-y-6 bg-white shadow-lg border border-gray-100">
        <DialogHeader className="pb-4 border-b border-gray-100">
          <DialogTitle className="text-xl font-semibold text-gray-900 tracking-tight">
            Log Progress
          </DialogTitle>
          <p className="text-sm text-gray-500 mt-1">
            {item.subtask_title || item.template_name || item.title || "Task"}
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Progress Input */}
          <div className="space-y-2">
            <Label htmlFor="progress" className="text-sm font-medium text-gray-700">
              Progress (%)
            </Label>
            <Input
              id="progress"
              type="number"
              min={0}
              max={100}
              value={progress}
              onChange={(e) => setProgress(e.target.value)}
              placeholder={`${currentProgress}% currently`}
              className="h-11 text-gray-900 placeholder:text-gray-400"
            />
            <p className="text-xs text-gray-500">Enter a new progress value (0–100)</p>
          </div>

          {/* Comment */}
          <div className="space-y-2">
            <Label htmlFor="comment" className="text-sm font-medium text-gray-700">
              Comment <span className="text-gray-400">(optional)</span>
            </Label>
            <textarea
              id="comment"
              className="w-full rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition p-3 text-sm text-gray-900 resize-none"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              placeholder="Add a note about your progress..."
            />
          </div>

          {/* File Upload - ONLY FOR TASKS */}
          {taskId && !item.subtask_id && (
            <div className="space-y-2">
              <Label className="text-sm font-medium text-gray-700">Attach Files</Label>
              <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
                {/* ✅ FIX: Pass the correct task ID */}
                <TaskFileManager taskId={taskId} />
              </div>
            </div>
          )}

          {/* Info message for subtasks */}
          {item.subtask_id && (
            <div className="rounded-md bg-blue-50 border border-blue-200 p-3">
              <p className="text-xs text-blue-700">
                💡 File attachments are available at the task level. Files can be viewed in the task's log history.
              </p>
            </div>
          )}

          {/* Footer */}
          <DialogFooter className="pt-4 border-t border-gray-100 flex justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="min-w-[100px] border-gray-300"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="min-w-[140px] bg-zinc-600 hover:bg-zinc-800 text-white font-medium"
            >
              {loading ? "Submitting..." : "Submit Progress"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}