import React, { useState, useEffect } from "react";
import axios from "axios";
import { Loader2, PlusCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function InlineAddSubtaskRow({ taskId, taskAssignedUserId, onSubtaskAdded }) {
  const { authHeaders } = useAuth();

  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState(0);
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("Not Started");
  const [users, setUsers] = useState([]);
  const [dueDate, setDueDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Fetch subtask templates
  useEffect(() => {
    axios
      .get(`${BASE_URL}/get_subtask_templates.php?task_id=${taskId}`)
      .then((res) => setTemplates(res.data || []))
      .catch(console.error);
  }, [taskId]);

  // Fetch users
  useEffect(() => {
    axios
      .get(`${BASE_URL}/get_users.php`)
      .then((res) => setUsers(res.data.users || []))
      .catch(console.error);
  }, []);

  const handleAdd = async () => {
    if (!templateId) {
      setError("Please select a template");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await axios.post(
        `${BASE_URL}/add_subtask.php`,
        {
          task_id: taskId,
          template_id: templateId,
          description,
          status,
          assigned_to_user_id: taskAssignedUserId,
          due_date: dueDate || null,
        },
        {
          headers: authHeaders,
        }
      );

      if (res.data.success) {
        onSubtaskAdded(res.data.subtask);
        setTemplateId(0);
        setDescription("");
        setAssignedTo("");
        setDueDate("");
      } else {
        setError(res.data.error || "Failed to add subtask");
      }
    } catch (err) {
      console.error(err);
      setError("Server error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <tr className="bg-muted/30 hover:bg-muted/50 transition-colors">
      <td colSpan={8} className="p-4">
        <div className="flex flex-col md:flex-row flex-wrap gap-3 items-center">
          {/* Template */}
          <Select
            value={templateId ? String(templateId) : ""}
            onValueChange={(val) => setTemplateId(parseInt(val))}
          >
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Select template" />
            </SelectTrigger>
            <SelectContent>
              {templates.map((t) => (
                <SelectItem key={t.id} value={String(t.id)}>
                  {t.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Description */}
          <Input
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="flex-1 min-w-[180px]"
          />

          {/* Status */}
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Not Started">Not Started</SelectItem>
              <SelectItem value="In Progress">In Progress</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
            </SelectContent>
          </Select>

          {/* Due Date */}
          <Input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-40"
          />

          {/* Add button */}
          <Button
            onClick={handleAdd}
            disabled={loading}
            className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white"
          >
            {loading ? (
              <Loader2 className="animate-spin h-4 w-4" />
            ) : (
              <PlusCircle className="h-4 w-4" />
            )}
            Add
          </Button>
        </div>

        {error && (
          <p className="text-sm text-red-500 mt-2 font-medium">{error}</p>
        )}
      </td>
    </tr>
  );
}
