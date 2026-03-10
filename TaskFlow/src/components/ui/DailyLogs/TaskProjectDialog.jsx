import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../shadcn_components/dialog";
import { Badge } from "../shadcn_components/badge";
import { MapPin, Phone, User, Calendar, ExternalLink } from "lucide-react";
import ProjectAttachments from "../Projects/ProjectAttachements";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TaskProjectDialog({ open, onOpenChange, projectId }) {
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  useEffect(() => {
    if (!open || !projectId) return;

    setLoading(true);
    setError(null);

    fetch(`${BASE_URL}/get_project_details.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ project_id: projectId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) throw new Error(data.error);
        setProject(data.project);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [open, projectId]);

  const mapsLink =
    project?.Latitude && project?.Longitude
      ? `https://www.google.com/maps?q=${project.Latitude},${project.Longitude}`
      : project?.customer_address
      ? `https://www.google.com/maps/search/${encodeURIComponent(project.customer_address)}`
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Project Details</DialogTitle>
        </DialogHeader>

        {loading && <p className="text-sm text-muted-foreground">Loading...</p>}
        {error   && <p className="text-sm text-red-600">{error}</p>}

        {project && (
          <div className="space-y-6 text-sm">

            {/* Title */}
            <h2 className="text-2xl font-semibold">{project.name}</h2>

            {/* Status */}
            <Badge variant={project.status === "Completed" ? "success" : "secondary"}>
              {project.status}
            </Badge>

            {/* Description */}
            {project.description && (
              <div className="prose max-w-none">
                <div dangerouslySetInnerHTML={{ __html: project.description }} />
              </div>
            )}

            {/* Meta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4" />
                <span>Created by: <strong>{project.created_by_name}</strong></span>
              </div>

              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                <span>
                  {project.start_date || "—"} → {project.end_date || "—"}
                </span>
              </div>

              {project.customer_name && (
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  <span>Customer: <strong>{project.customer_name}</strong></span>
                </div>
              )}

              {project.customer_phone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  <a href={`tel:${project.customer_phone}`} className="text-blue-600">
                    {project.customer_phone}
                  </a>
                </div>
              )}

              {mapsLink && (
                <div className="flex items-center gap-2 col-span-full">
                  <MapPin className="w-4 h-4" />
                  <a
                    href={mapsLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 inline-flex items-center gap-1"
                  >
                    View on Google Maps <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>

            {/* Attachments */}
            <ProjectAttachments projectId={projectId} />

          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}