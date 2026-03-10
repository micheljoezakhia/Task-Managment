import React, { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../shadcn_components/dialog";
import { Button } from "../shadcn_components/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../shadcn_components/select";
import { Input } from "../shadcn_components/input";
import { Loader2 } from "lucide-react";
import axios from "axios";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AddSubtaskModal({ open, onClose, task, onSubtaskAdded }) {
  const { authHeaders } = useAuth();

  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Not Started");
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Fetch subtask templates whenever modal opens for a valid task
  useEffect(() => {
    if (!open || !task?.id) return;

    axios
      .get(`${BASE_URL}/get_subtask_templates.php?task_id=${task.id}`)
      .then((res) => {
        const data = res.data.templates || [];
        setTemplates(data);
        setTemplateId(data.length > 0 ? String(data[0].id) : ""); // default to first template
      })
      .catch((err) => {
        console.error("Error fetching subtask templates:", err);
        setTemplates([]);
      });
  }, [open, task]);

  const handleSave = async () => {
    if (!templateId) {
      setError("Please select a subtask template.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await axios.post(
        `${BASE_URL}/add_subtask.php`,
        {
          task_id: task.id,
          template_id: templateId,
          description,
          status,
          assigned_to_user_id: task.assigned_to_user_id, // uses task's assigned user
          project_id: task.project_id,
          due_date: dueDate || null,
        },
        { headers: authHeaders }
      );

      if (res.data.success) {
        onSubtaskAdded(res.data.subtask);
        onClose();
      } else {
        setError(res.data.error || "Failed to add subtask.");
      }
    } catch (err) {
      console.error(err);
      setError("Server error while adding subtask.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Subtask</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Subtask Template Selector */}
          <Select value={templateId} onValueChange={setTemplateId}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select subtask template" />
            </SelectTrigger>
            <SelectContent>
              {templates.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Subtask Description */}
          <Input
            placeholder="Subtask description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          {/* Subtask Status */}
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Not Started">Not Started</SelectItem>
              <SelectItem value="In Progress">In Progress</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
            </SelectContent>
          </Select>

          {/* Subtask Due Date */}
          <Input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />

          {/* Error Message */}
          {error && <p className="text-destructive text-sm">{error}</p>}
        </div>

        <DialogFooter className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="animate-spin h-4 w-4 mr-2" />}
            Save Subtask
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
