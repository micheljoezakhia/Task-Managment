import React, { useMemo, useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { ChevronDown, ChevronRight, Trash2, FileText, PlusCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import ProductBadge from "./ProductBadge";
import AttachProduct from "./AttachProduct";
import BookingDialog from "../Cars/BookingDialog";
import ViewCarBooking from "./ViewCarBooking";
import ProjectInfoModal from "./ProjectInfoModal";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const AFTER_SALES_TEAM_ID = 16;

function BookingStatusPill({ bookingStatus, overrideHasBooking }) {
  const isLoading = bookingStatus === undefined && !overrideHasBooking;
  const hasKnown = bookingStatus === "Pending" || bookingStatus === "Confirmed";
  const hasNone = bookingStatus === null;

  if (isLoading) return <Badge variant="secondary" className="text-[10px] py-0.5 px-2">Checking…</Badge>;
  if (hasKnown) {
    const variant = bookingStatus === "Confirmed" ? "success" : "secondary";
    return <Badge variant={variant} className="text-[10px] py-0.5 px-2">Car: {bookingStatus}</Badge>;
  }
  if (overrideHasBooking) return <Badge variant="secondary" className="text-[10px] py-0.5 px-2">Car Booking</Badge>;
  if (hasNone) return <Badge variant="outline" className="text-[10px] py-0.5 px-2">No Car Booking</Badge>;
  return null;
}

export default function TaskListRow({
  task,
  bookingStatus,           // "Pending" | "Confirmed" | null | undefined (same as TaskCard)
  expanded,
  onToggleExpand,
  onLogProgress,
  onViewLogs,
  onDelete,
}) {
  const { userId, isAdmin, authHeaders } = useAuth();
  const [showProjectInfo, setShowProjectInfo] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  // After-Sales product links
  const isAfterSales = Number(task.team_id) === AFTER_SALES_TEAM_ID;
  const [links, setLinks] = useState([]);
  const canEditProduct = useMemo(() => {
    const isAssignee = String(userId) === String(task.assigned_to_user_id);
    return isAdmin || isAssignee;
  }, [userId, isAdmin, task.assigned_to_user_id]);

  useEffect(() => {
    let abort = false;
    async function load() {
      if (!isAfterSales) return;
      try {
        const res = await fetch(
          `${BASE_URL}/task_product_link.php?action=list&task_id=${task.id}`,
          { headers: { ...authHeaders } }
        );
        const data = await res.json();
        if (!abort && data?.success) setLinks(data.items || []);
      } catch {}
    }
    load();
    return () => { abort = true; };
  }, [task.id, isAfterSales, authHeaders]);

  // Delete
  const canDelete = String(userId) === String(task.created_by_user_id);
  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this task?")) return;
    try {
      const res = await fetch(`${BASE_URL}/delete_task.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ task_id: task.id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to delete");
      onDelete?.(task.id);
    } catch (e) {
      toast.error("Error deleting task: " + e.message);
    }
  };

  // Car booking local UI (same UX as card)
  const [bookOpen, setBookOpen] = useState(false);
  const [viewBookingOpen, setViewBookingOpen] = useState(false);
  const [overrideHasBooking, setOverrideHasBooking] = useState(false);
  useEffect(() => {
    if (typeof bookingStatus === "string") setOverrideHasBooking(false);
  }, [bookingStatus]);

  const effectiveHasBooking =
    bookingStatus === "Pending" ||
    bookingStatus === "Confirmed" ||
    overrideHasBooking;

  // Compact progress bar (matches card)
  const ProgressMini = ({ pct = 0 }) => (
    <div className="flex items-center gap-2">
      <div className="h-2 w-28 overflow-hidden rounded-full bg-gray-300">
        <div
          className="h-2 rounded-l-full bg-blue-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-gray-500">{pct}%</span>
    </div>
  );

  return (
    <>
      {/* Main row */}
      <tr className="hover:bg-gray-50 transition-colors">
        {/* Task / expand */}
        <td className="px-3 pr-2 py-2 align-top w-[35%]">
          <div className="flex items-start gap-2">
            {task.subtasks?.length > 0 && (
              <button
                onClick={() => onToggleExpand(task.id)}
                className="mt-1 text-gray-400 hover:text-gray-600 transition-colors"
              >
                {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-900">
                  {task.template_name || "Untitled Task"}
                </span>
                <Badge variant={task.status === "Completed" ? "success" : "secondary"} className="px-2 py-0.5 text-[10px]">
                  {task.status}
                </Badge>
              </div>

              {/* description */}
              {task.description ? (
                <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">{task.description}</p>
              ) : (
                <p className="mt-0.5 text-xs italic text-gray-400">No description</p>
              )}

              {/* progress */}
              {typeof task.current_progress_percent !== "undefined" && (
                <div className="mt-1"><ProgressMini pct={task.current_progress_percent} /></div>
              )}

              {/* After-Sales product badges */}
              {isAfterSales && (
                <div className="mt-1 flex flex-wrap gap-2">
                  {links.map((link) => (
                    <ProductBadge
                      key={link.id}
                      product={{ name: link.product_name || "Unknown", serial: link.serial_text }}
                      canEdit={canEditProduct}
                      onDetach={async () => {
                        try {
                          const fd = new FormData();
                          fd.append("action", "detach");
                          fd.append("id", String(link.id));
                          const res = await fetch(`${BASE_URL}/task_product_link.php`, {
                            method: "POST",
                            headers: { ...authHeaders },
                            body: fd,
                          });
                          const data = await res.json();
                          if (!data.success) throw new Error(data.error || "Detach failed");
                          setLinks((prev) => prev.filter((x) => x.id !== link.id));
                        } catch (e) {
                          toast.error(e.message);
                        }
                      }}
                    />
                  ))}
                  {canEditProduct && (
                    <ProductBadge product={null} canEdit onAttach={() => setAttachOpen(true)} />
                  )}
                </div>
              )}
            </div>
          </div>
        </td>

        {/* Project (click for modal) */}
        <td className="px-2 py-2 align-top w-[20%]">
          {task.project_name ? (
            <button
              onClick={() => setShowProjectInfo(true)}
              className="text-sm text-blue-600 hover:text-blue-700 underline"
            >
              {task.project_name}
            </button>
          ) : (
            <span className="text-sm text-gray-400">N/A</span>
          )}
        </td>

        {/* Assigned To */}
        <td className="px-6 py-4 whitespace-nowrap">
          <span className="text-sm text-gray-700">{task.assigned_to || "—"}</span>
        </td>

        {/* Dates */}
        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{task.start_date || "—"}</td>
        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">{task.due_date || "—"}</td>

        {/* Actions (match card) */}
        <td className="px-6 py-4">
          <div className="flex flex-col gap-2 min-w-[220px]">
            <div className="flex gap-2">
              <Button size="sm" onClick={() => onLogProgress(task)}>Log</Button>
              <Button size="sm" variant="outline" onClick={() => onViewLogs(task)}>View Logs</Button>
            </div>

            {(task.team_id === 9 || task.team_id === 10) && (
              <Button
                size="sm"
                variant="outline"
                className="gap-2"
                onClick={() => window.dispatchEvent(new CustomEvent("navigate-risk-assessment", { detail: task }))}
                title="Risk Assessment"
              >
                <FileText className="h-4 w-4" /> Risk Assessment
              </Button>
            )}

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                className="flex-1"
                onClick={() => setViewBookingOpen(true)}
              >
                {effectiveHasBooking ? "See Car Booking" : "Car Booking"}
              </Button>
              <BookingStatusPill bookingStatus={bookingStatus} overrideHasBooking={overrideHasBooking} />
            </div>

            {canDelete && (
              <Button
                size="icon"
                variant="ghost"
                title="Delete Task"
                onClick={handleDelete}
                className="self-start text-red-500 hover:text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </div>
        </td>
      </tr>

      {/* Subtasks expanded */}
      {expanded && task.subtasks?.map(sub => (
        <tr key={sub.id} className="bg-gray-50 hover:bg-gray-100 transition-colors">
          <td className="px-6 py-4" colSpan={1}>
            <div className="flex items-center gap-2 pl-6">
              <div className="w-2 h-2 rounded-full bg-gray-400" />
              <span className="text-sm text-gray-700">{sub.title}</span>
            </div>
          </td>
          <td className="px-6 py-4 text-sm text-blue-600">{sub.project_name || "—"}</td>
          <td className="px-6 py-4 text-sm text-gray-600">{sub.assigned_to || "—"}</td>
          <td className="px-6 py-4 text-sm text-gray-600">{sub.start_date || "—"}</td>
          <td className="px-6 py-4 text-sm text-gray-600">{sub.due_date || "—"}</td>
          <td className="px-6 py-4">
            <div className="flex gap-2">
              <Button size="sm" onClick={() => onLogProgress(sub)}>Log</Button>
              <Button size="sm" variant="outline" onClick={() => onViewLogs(sub)}>View Logs</Button>
            </div>
          </td>
        </tr>
      ))}

      {/* Project modal */}
      <ProjectInfoModal
        open={showProjectInfo}
        onOpenChange={setShowProjectInfo}
        projectId={task.project_id}
      />

      {/* Car booking modals */}
      <ViewCarBooking
        open={viewBookingOpen}
        onClose={() => setViewBookingOpen(false)}
        taskId={task.id}
        authHeaders={authHeaders}
        onFoundBooking={() => setOverrideHasBooking(true)}
        onCreateRequest={() => {
          setViewBookingOpen(false);
          setBookOpen(true);
        }}
      />
      <BookingDialog
        open={bookOpen}
        onClose={() => {
          setBookOpen(false);
          setOverrideHasBooking(true);
        }}
        task={task}
        project={null}
        car={null}
      />

      {/* Attach product (After-Sales) */}
      {isAfterSales && (
        <AttachProduct
          open={attachOpen}
          onOpenChange={setAttachOpen}
          taskId={task.id}
          onAttached={(savedItem) => setLinks((prev) => [...prev, savedItem])}
        />
      )}
    </>
  );
}
