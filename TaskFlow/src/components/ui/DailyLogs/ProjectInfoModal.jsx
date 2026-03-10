import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../shadcn_components/dialog";
import ProjectInfo from "../Projects/ProjectInfo";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ProjectInfoModal({ open, onOpenChange, projectId }) {
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open && projectId) {
      setLoading(true);
      setError(null);

      fetch(`${BASE_URL}/get_projects.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAdmin: true }), // you can send teamIds & isAdmin from context
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.projects) {
            const found = data.projects.find((p) => p.id === projectId);
            setProject(found || null);
          } else {
            setError("No project found");
          }
        })
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }
  }, [open, projectId]);

  if (!projectId) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Project Information</DialogTitle>
        </DialogHeader>

        {loading && <p className="text-sm text-muted-foreground">Loading...</p>}
        {error && <p className="text-sm text-red-500">{error}</p>}
        {project && <ProjectInfo project={project} />}
      </DialogContent>
    </Dialog>
  );
}
