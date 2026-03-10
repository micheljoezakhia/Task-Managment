import React, { useState } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/shadcn_components/select";
import { format } from "date-fns";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function InlineEditTaskRow({
  task,
  taskTemplates,
  users,
  authHeaders,
  onTaskUpdated,
  onCancel,
}) {
  const [templateId, setTemplateId] = useState(
    task.template_id ? String(task.template_id) : taskTemplates[0]?.id ? String(taskTemplates[0].id) : ""
  );
  const [description, setDescription] = useState(task.description || "");
  const [status, setStatus] = useState(task.status || "Not Started");
  const [dueDate, setDueDate] = useState(task.due_date ? new Date(task.due_date) : null);
  const [assignedToUserId, setAssignedToUserId] = useState(task.assigned_to_user_id || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) return;

    if (!templateId) {
      toast.error("Please select a template before saving.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        task_id: task.id,
        template_id: parseInt(templateId),
        description,
        status,
        due_date: dueDate ? format(dueDate, "yyyy-MM-dd") : null,
        assigned_to_user_id: assignedToUserId || null,
      };

      const res = await fetch(`${BASE_URL}/edit_task.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Task updated successfully");
        onTaskUpdated(data.task);
      } else {
        toast.error("Failed to update task: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      toast.error("Error updating task");
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="bg-yellow-50">
      {/* Template */}
      <td className="px-4 py-2">
        <Select value={templateId} onValueChange={setTemplateId}>
          <SelectTrigger>
            <SelectValue placeholder="Select template" />
          </SelectTrigger>
          <SelectContent>
            {taskTemplates.map((tpl) => (
              <SelectItem key={tpl.id} value={String(tpl.id)}>
                {tpl.name}
              </SelectItem>
            ))}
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

      {/* Due Date */}
      <td className="px-4 py-2">
        <input
          type="date"
          className="border rounded px-2 py-1"
          value={dueDate ? format(dueDate, "yyyy-MM-dd") : ""}
          onChange={(e) => setDueDate(e.target.value ? new Date(e.target.value) : null)}
        />
      </td>

      {/* Assigned User */}
      <td className="px-4 py-2">
        <Select
          value={assignedToUserId ? String(assignedToUserId) : ""}
          onValueChange={(val) => setAssignedToUserId(val ? Number(val) : "")}
        >
          <SelectTrigger>
            <SelectValue placeholder="Assign user" />
          </SelectTrigger>
          <SelectContent>
            {users.map((u) => (
              <SelectItem key={u.id} value={String(u.id)}>
                {u.username} {u.is_admin ? "(Admin)" : ""}
              </SelectItem>
            ))}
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
