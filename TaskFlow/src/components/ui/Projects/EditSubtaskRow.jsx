import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/shadcn_components/select";
import { format } from "date-fns";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function InlineEditSubtaskRow({
  subtask,
  users = [],
  onSubtaskUpdated,
  onCancel,
}) {
  const { authHeaders } = useAuth();

  const [subtaskTemplates, setSubtaskTemplates] = useState([]);
  const [templateId, setTemplateId] = useState(subtask.template_id || "-1");
  const [description, setDescription] = useState(subtask.description || "");
  const [status, setStatus] = useState(subtask.status || "Not Started");
  const [startDate, setStartDate] = useState(subtask.start_date ? new Date(subtask.start_date) : new Date());
  const [dueDate, setDueDate] = useState(subtask.due_date ? new Date(subtask.due_date) : null);
  const [assignedTo, setAssignedTo] = useState(subtask.assigned_to_user_id ? String(subtask.assigned_to_user_id) : "-1");
  const [saving, setSaving] = useState(false);

  // -----------------------------
  // Fetch subtask templates for this task
  // -----------------------------
  useEffect(() => {
    if (!subtask.task_id) return;

    fetch(`${BASE_URL}/get_subtask_templates.php?task_id=${subtask.task_id}`, { headers: authHeaders })
      .then(res => res.json())
      .then(data => {
        if (data.templates && data.templates.length > 0) {
          setSubtaskTemplates(data.templates);
        } else {
          // fallback to current template if missing
          setSubtaskTemplates([{ id: subtask.template_id, title: subtask.title }]);
        }
      })
      .catch(() => {
        toast.error("Failed to load subtask templates");
        setSubtaskTemplates([{ id: subtask.template_id, title: subtask.title }]);
      });
  }, [subtask.task_id, subtask.template_id, subtask.title, authHeaders]);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        subtask_id: subtask.id,
        template_id: templateId !== "-1" ? parseInt(templateId) : null,
        description,
        status,
        start_date: startDate ? format(startDate, "yyyy-MM-dd") : null,
        due_date: dueDate ? format(dueDate, "yyyy-MM-dd") : null,
        assigned_to_user_id: assignedTo !== "-1" ? parseInt(assignedTo) : null,
      };

      const res = await fetch(`${BASE_URL}/edit_subtask.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Subtask updated successfully")
        onSubtaskUpdated(data.subtask);
      } else {
        toast.error("Failed to update subtask: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      toast.error("Network error while updating subtask");
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="bg-gray-50">
      {/* Template */}
      <td className="px-8 py-2">
        <Select value={templateId} onValueChange={setTemplateId}>
          <SelectTrigger><SelectValue placeholder="Select template" /></SelectTrigger>
          <SelectContent>
            {subtaskTemplates.length > 0
              ? subtaskTemplates.map((tpl) => (
                  <SelectItem key={tpl.id} value={String(tpl.id)}>
                    {tpl.title}
                  </SelectItem>
                ))
              : <SelectItem value="-1" disabled>No templates available</SelectItem>
            }
          </SelectContent>
        </Select>
      </td>

      {/* Description */}
      <td className="px-4 py-2">
        <input
          type="text"
          className="border rounded px-2 py-1 w-full"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </td>

      {/* Status */}
      <td className="px-4 py-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Not Started">Not Started</SelectItem>
            <SelectItem value="In Progress">In Progress</SelectItem>
            <SelectItem value="Completed">Completed</SelectItem>
          </SelectContent>
        </Select>
      </td>

      {/* Start Date */}
      <td className="px-4 py-2">
        <input
          type="date"
          className="border rounded px-2 py-1"
          value={startDate ? startDate.toISOString().split("T")[0] : ""}
          onChange={(e) => setStartDate(e.target.value ? new Date(e.target.value) : null)}
        />
      </td>

      {/* Due Date */}
      <td className="px-4 py-2">
        <input
          type="date"
          className="border rounded px-2 py-1"
          value={dueDate ? dueDate.toISOString().split("T")[0] : ""}
          onChange={(e) => setDueDate(e.target.value ? new Date(e.target.value) : null)}
        />
      </td>

      {/* Assigned To */}
      <td className="px-4 py-2">
        <Select value={assignedTo} onValueChange={setAssignedTo}>
          <SelectTrigger><SelectValue placeholder="Assign user" /></SelectTrigger>
          <SelectContent>
            {users.length > 0
              ? users.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    {u.username}
                  </SelectItem>
                ))
              : <SelectItem value="-1" disabled>No users available</SelectItem>
            }
          </SelectContent>
        </Select>
      </td>

      {/* Actions */}
      <td className="px-4 py-2 flex gap-2">
        <Button size="sm" onClick={handleSave} disabled={saving}>
          {saving ? "Saving..." : "Save"}
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      </td>
    </tr>
  );
}
