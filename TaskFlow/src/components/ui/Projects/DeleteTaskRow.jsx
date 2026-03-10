import React, { useState } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { toast } from "sonner";
const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function InlineDeleteTaskRow({ task, authHeaders, onDeleted, onCancel }) {
  const [deleting, setDeleting] = useState(false);

const handleDelete = async () => {
  if (deleting) return;

  setDeleting(true);
  try {
    const res = await fetch(`${BASE_URL}/delete_task.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({ task_id: task.id }),
    });

    const data = await res.json();
    if (data?.success) {
      onDeleted(task.id);
    } else {
      toast.error(data?.error || "Failed to delete task");
    }
  } catch {
    toast.error("Network error while deleting task");
  } finally {
    setDeleting(false);
  }
};

  return (
    <tr className="bg-destructive/10">
      <td colSpan={7} className="px-4 py-3">
        <div className="flex items-center justify-between">
          <span className="text-sm">
            Are you sure you want to delete task{" "}
            <strong className="font-medium">{task.template_name}</strong>?
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="destructive"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? "Deleting..." : "Delete"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={onCancel}
              disabled={deleting}
            >
              Cancel
            </Button>
          </div>
        </div>
      </td>
    </tr>
  );
}
