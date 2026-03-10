import { useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import { Input } from "@/components/ui/shadcn_components/input";
import { format } from "date-fns";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function InlineAddTaskRow({ projectId, teamId, users, onTaskAdded }) {
  const { userId, isAdmin } = useAuth();

  const [taskTemplates, setTaskTemplates] = useState([]);
  const [templateId, setTemplateId] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Not Started");
  const [startDate, setStartDate] = useState(new Date());
  const [dueDate, setDueDate] = useState(null);
  const [assignedToUserId, setAssignedToUserId] = useState(userId);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Fetch task templates for this team
  useEffect(() => {
    if (!teamId) return;

    fetch(`${BASE_URL}/get_task_templates.php?team_id=${teamId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.templates) {
          setTaskTemplates(data.templates);
          if (data.templates.length > 0) setTemplateId(String(data.templates[0].id));
        } else {
          setTaskTemplates([]);
        }
      })
      .catch((err) => console.error("Error fetching templates:", err));
  }, [teamId]);

  const handleSave = async () => {
    if (!templateId) {
      setError("Please select a task template.");
      return;
    }

    setLoading(true);
    setError("");

    const payload = {
      project_id: projectId,
      team_id: teamId,
      template_id: parseInt(templateId),
      description,
      status,
      start_date: startDate ? format(startDate, "yyyy-MM-dd") : null,
      due_date: dueDate ? format(dueDate, "yyyy-MM-dd") : null,
      assigned_to_user_id: assignedToUserId || userId,
      created_by_user_id: userId,
    };

    try {
      const res = await fetch(`${BASE_URL}/add_tasks.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-Id": userId,
          "X-User-Role": isAdmin ? "admin" : "user",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.success) {
        // reset form
        setTemplateId(taskTemplates[0]?.id || "");
        setDescription("");
        setStatus("Not Started");
        setStartDate(new Date());
        setDueDate(null);
        setAssignedToUserId(userId);

        if (onTaskAdded) onTaskAdded(data.task);
      } else {
        setError(data.error || "Failed to add task");
      }
    } catch (err) {
      console.error(err);
      setError("Error creating task");
    } finally {
      setLoading(false);
    }
  };

  return (
    <tr className="bg-muted/30 hover:bg-muted/50 transition-colors">
  {/* Arrow toggle placeholder */}
  <td className="p-2"></td>

  {/* Assigned User */}
  <td className="p-2">
    <Select
      value={String(assignedToUserId)}
      onValueChange={(val) => setAssignedToUserId(Number(val))}
    >
      <SelectTrigger className="w-48">
        <SelectValue placeholder="Assign User" />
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

  {/* Task Template */}
  <td className="p-2">
    <Select value={templateId} onValueChange={setTemplateId}>
      <SelectTrigger className="w-48">
        <SelectValue placeholder="Task Template" />
      </SelectTrigger>
      <SelectContent>
        {taskTemplates.map((t) => (
          <SelectItem key={t.id} value={String(t.id)}>
            {t.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </td>

  {/* Description */}
  <td className="p-2">
    <Input
      value={description}
      onChange={(e) => setDescription(e.target.value)}
      placeholder="Task description"
      className="w-full"
    />
  </td>

  {/* Status */}
  <td className="p-2">
    <Select value={status} onValueChange={setStatus}>
      <SelectTrigger className="w-40">
        <SelectValue placeholder="Status" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="Not Started">Not Started</SelectItem>
        <SelectItem value="In Progress">In Progress</SelectItem>
        <SelectItem value="Completed">Completed</SelectItem>
      </SelectContent>
    </Select>
  </td>

  {/* Due Date */}
  <td className="p-2">
    <Input
      type="date"
      value={dueDate ? format(dueDate, "yyyy-MM-dd") : ""}
      onChange={(e) => setDueDate(e.target.value ? new Date(e.target.value) : null)}
      className="w-40"
    />
  </td>

  {/* Files (empty for add row) */}
  <td className="p-2 text-sm text-gray-500">N/A</td>

  {/* Progress (empty for add row) */}
  <td className="p-2 text-sm text-gray-500">N/A</td>

  {/* Actions (Save button) */}
  <td className="p-2">
    <Button onClick={handleSave} disabled={loading} className="w-24">
      {loading ? "Saving..." : "Save"}
    </Button>
    {error && <p className="text-destructive text-xs mt-1">{error}</p>}
  </td>
</tr>

  );
}
