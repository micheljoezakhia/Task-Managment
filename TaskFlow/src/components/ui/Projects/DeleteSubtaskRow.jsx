import React, { useState } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function InlineDeleteSubtaskRow({ subtask, onDeleted, onCancel }) {
  const { authHeaders } = useAuth();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete subtask "${subtask.title}"?`)) return;

    setDeleting(true);
    try {
      const res = await fetch(`${BASE_URL}/delete_subtask.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ subtask_id: subtask.id }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Subtask deleted");
        onDeleted(subtask.id); // pass id back so parent can filter
      } else {
        toast.error(data?.error || "Failed to delete subtask");
      }
    } catch (err) {
      toast.error("Error deleting subtask");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <tr className="bg-red-50 text-red-800">
      <td className="px-8 py-2 font-semibold">{subtask.title}</td>
      <td className="px-4 py-2">{subtask.description}</td>
      <td className="px-4 py-2">{subtask.status}</td>
      <td className="px-4 py-2">{subtask.start_date || "N/A"}</td>
      <td className="px-4 py-2">{subtask.due_date || "N/A"}</td>
      <td className="px-4 py-2">{subtask.assigned_to_username || "Unassigned"}</td>
      <td className="px-4 py-2 flex gap-2">
        <Button size="sm" variant="destructive" onClick={handleDelete} disabled={deleting}>
          {deleting ? "Deleting..." : "Delete"}
        </Button>
        <Button size="sm" variant="secondary" onClick={onCancel} disabled={deleting}>
          Cancel
        </Button>
      </td>
    </tr>
  );
}
