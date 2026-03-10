import React, { useState, useMemo, useEffect, memo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "../shadcn_components/card";
import { Badge } from "../shadcn_components/badge";
import { Button } from "../shadcn_components/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import CustomerDetailsDialog from "./CustomerDetailsDialog";
import TaskProjectDialog from "./TaskProjectDialog";
import AddSubtaskModal from "./AddSubtaskModal";
import { PlusCircle, Trash2, FileText, ChevronDown, ChevronUp, ShieldAlert } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import ProductBadge from "./ProductBadge";
import AttachProduct from "./AttachProduct";
import BookingDialog from "../Cars/BookingDialog";
import ViewCarBooking from "./ViewCarBooking";
import { toast } from "sonner";

// ── NEW: RA flow imports ───────────────────────────────────────────────────
import RAFlowDrawer, { RAStatusPill } from "./RAFlowDrawer";
import { useRAStatus } from "@/hooks/useRAStatus";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// ─── Description Display (unchanged) ──────────────────────────────────────
const DescriptionDisplay = memo(({ description }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showExpandButton, setShowExpandButton] = useState(false);
  const descriptionRef = React.useRef(null);

  useEffect(() => {
    if (descriptionRef.current && description) {
      const element = descriptionRef.current;
      setShowExpandButton(element.scrollHeight > element.clientHeight);
    }
  }, [description]);

  if (!description) return null;

  return (
    <div className="space-y-1">
      <p
        ref={descriptionRef}
        className={`break-words text-sm text-muted-foreground transition-all duration-300 whitespace-pre-line ${
          isExpanded ? "" : "line-clamp-2"
        }`}
      >
        {description}
      </p>
      {showExpandButton && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors"
          aria-expanded={isExpanded}
        >
          {isExpanded ? <>Show less <ChevronUp className="h-3 w-3" /></> : <>Show more <ChevronDown className="h-3 w-3" /></>}
        </button>
      )}
    </div>
  );
});
DescriptionDisplay.displayName = "DescriptionDisplay";

// ─── Smart RA Button ───────────────────────────────────────────────────────
/**
 * Shows different CTAs depending on the RA state for this task + user.
 * Urgency is signalled visually without any navigation.
 */
const RAButton = memo(({ task, onOpen, raStatus }) => {
  const isRaTask = task.team_id === 9 || task.team_id === 10;
  if (!isRaTask) return null;

  const buttonConfig = {
    loading:    { label: "Risk Assessment",         variant: "outline",      urgent: false },
    none:       { label: "Create Risk Assessment",  variant: "outline",      urgent: false },
    draft:      { label: "Continue RA Draft",       variant: "outline",      urgent: false },
    needs_ack:  { label: "Review & Acknowledge RA", variant: "destructive",  urgent: true  },
    ack_pending:{ label: "View RA Status",          variant: "outline",      urgent: false },
    complete:   { label: "View RA",                 variant: "outline",      urgent: false },
    ptw_issued: { label: "View Permit to Work",     variant: "outline",      urgent: false, highlight: true },
    error:      { label: "Risk Assessment",         variant: "outline",      urgent: false },
  };

  const cfg = buttonConfig[raStatus.status] ?? buttonConfig.none;

  return (
    <div className="mt-2 space-y-1.5">
      <Button
        variant={cfg.variant}
        className={`w-full gap-2 relative ${
          cfg.urgent     ? "border-red-300 text-red-700 hover:bg-red-50 bg-red-50 font-semibold"
          : cfg.highlight ? "border-emerald-300 text-emerald-700 hover:bg-emerald-50 bg-emerald-50 font-semibold"
          : ""
        }`}
        size="sm"
        onClick={onOpen}
        disabled={raStatus.status === "loading"}
      >
        <ShieldAlert className={`h-4 w-4 ${cfg.urgent ? "text-red-600" : cfg.highlight ? "text-emerald-600" : ""}`} />
        {cfg.label}
        {cfg.urgent && (
          <span className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-red-500 rounded-full border-2 border-white" />
        )}
      </Button>
      <div className="flex justify-center">
        <RAStatusPill status={raStatus.status} />
      </div>
    </div>
  );
});
RAButton.displayName = "RAButton";

// ─── TaskCard ──────────────────────────────────────────────────────────────
const TaskCard = memo(({
  task,
  productLinks = [],
  bookingStatus,
  onLogProgress,
  onViewLogs,
  onDelete,
}) => {
  const [showProjectInfo, setShowProjectInfo] = useState(false);
  const [showCustomerInfo, setShowCustomerInfo] = useState(false);
  const [showSubtaskModal, setShowSubtaskModal] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);
  const [viewBookingOpen, setViewBookingOpen] = useState(false);
  const [overrideHasBooking, setOverrideHasBooking] = useState(false);

  // ── RA drawer state ────────────────────────────────────────────────────
  const [raDrawerOpen, setRaDrawerOpen] = useState(false);

  const [links, setLinks] = useState(productLinks);
  useEffect(() => { setLinks(productLinks); }, [productLinks]);

  const { userId, isAdmin, teamsLed, authHeaders } = useAuth();

  // ── RA status (lazy — only fetches when task has RA teams) ─────────────
  const isRaTask = task.team_id === 9 || task.team_id === 10;
  const raStatus = useRAStatus(
    isRaTask ? task.id : null,
    userId,
    authHeaders,
    isAdmin,
    teamsLed   // ← needed so the backend returns RAs visible to this user's role
  );

  const navigate = useNavigate();

  const canDelete = String(userId) === String(task.created_by_user_id);
  const canEditProduct = useMemo(() => {
    const isAssignee = String(userId) === String(task.assigned_to_user_id);
    return isAdmin || isAssignee;
  }, [userId, isAdmin, task.assigned_to_user_id]);

  const isAfterSales = Boolean(task.is_after_sales);

  useEffect(() => {
    if (typeof bookingStatus === "string") setOverrideHasBooking(false);
  }, [bookingStatus]);

  const handleCarAction = () => setViewBookingOpen(true);

  const handleDelete = async () => {
    try {
      const res = await fetch(`${BASE_URL}/delete_task.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ task_id: task.id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to delete");
      toast.success("Task deleted successfully!");
      onDelete?.(task.id);
    } catch (err) {
      toast.error("Error deleting task: " + err.message);
    }
  };

  const handleMakeOrder = () => {
    if (!task.project_id) { toast.error("This task is not linked to a project."); return; }
    navigate("/inventory", {
      state: { from: "task", taskId: task.id, projectId: task.project_id, projectName: task.project_name, initialTab: "products" },
    });
  };

  const hasKnownNone = bookingStatus === null;
  const hasKnownStatus = bookingStatus === "Pending" || bookingStatus === "Confirmed";
  const effectiveHasBooking = hasKnownStatus || overrideHasBooking;

  const renderBookingStatus = () => {
    if (hasKnownStatus) {
      return <Badge variant={bookingStatus === "Confirmed" ? "success" : "secondary"} className="text-[10px] py-0.5 px-2">Car: {bookingStatus}</Badge>;
    }
    if (overrideHasBooking) return <Badge variant="secondary" className="text-[10px] py-0.5 px-2">Car Booking</Badge>;
    if (hasKnownNone) return <Badge variant="outline" className="text-[10px] py-0.5 px-2">No Car Booking</Badge>;
    return null;
  };

  return (
    <>
      <Card className="relative flex w-full flex-col rounded-xl p-5 shadow-md transition hover:shadow-lg h-full">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex-1 space-y-1">
              <CardTitle className="break-words text-lg font-semibold sm:text-xl">
                {task.template_name || "Untitled Task"}
              </CardTitle>

              <DescriptionDisplay description={task.description} />

              <div className="mt-1 text-xs font-medium">
                {task.is_after_sales && task.customer_name && (
                  <button onClick={() => setShowCustomerInfo(true)} className="text-blue-600 hover:text-blue-700">
                    {task.customer_name}
                  </button>
                )}
                {!task.is_after_sales && task.project_name && task.project_id && (
                  <button onClick={() => setShowProjectInfo(true)} className="text-blue-600 hover:text-blue-700">
                    {task.project_name}
                  </button>
                )}
              </div>

              {task.team_name && (
                <p className="text-[10px] sm:text-xs text-muted-foreground mt-1">
                  Team: <span className="font-medium">{task.team_name}</span>
                </p>
              )}
              {task.assigned_to && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Assigned to: <span className="font-medium">{task.assigned_to}</span>
                </p>
              )}
              {task.created_by_name && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Created by: <span className="font-medium text-foreground">{task.created_by_name}</span>
                </p>
              )}

              {isAfterSales && (
                <div className="mt-2 flex flex-wrap gap-2">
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
                          const res = await fetch(`${BASE_URL}/task_product_link.php`, { method: "POST", headers: { ...authHeaders }, body: fd });
                          const data = await res.json();
                          if (!data.success) throw new Error(data.error || "Detach failed");
                          setLinks((prev) => prev.filter((x) => x.id !== link.id));
                          toast.success("Product detached");
                        } catch (e) { toast.error(e.message); }
                      }}
                    />
                  ))}
                  {canEditProduct && <ProductBadge product={null} canEdit onAttach={() => setAttachOpen(true)} />}
                </div>
              )}
            </div>

            <div className="flex flex-col items-end gap-2">
              <Badge
                variant={task.status === "Completed" ? "success" : "secondary"}
                className="self-start rounded-full px-2 py-0.5 text-xs sm:self-center"
              >
                {task.status}
              </Badge>
            </div>
          </div>

          {canDelete && (
            <Button
              variant="ghost" size="icon"
              onClick={() => setDeleteDialogOpen(true)}
              className="absolute right-2 top-2 rounded-full text-red-500 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}

          {task.current_progress_percent !== undefined && (
            <div className="mt-3 flex w-full flex-col items-center">
              <div className="h-2 w-11/12 overflow-hidden rounded-full bg-gray-300 sm:w-3/4">
                <div
                  className="h-2 rounded-l-full bg-blue-500 shadow-inner transition-all duration-300"
                  style={{ width: `${task.current_progress_percent}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-gray-500">{task.current_progress_percent}% complete</p>
            </div>
          )}
        </CardHeader>

        <CardContent className="mt-3 space-y-3">
          <div className="flex flex-col gap-1 text-xs text-muted-foreground sm:flex-row sm:justify-between">
            <span>Due: <span className="font-medium">{task.due_date || "N/A"}</span></span>
          </div>

          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:space-x-2">
            <Button className="flex-1" onClick={onLogProgress} size="sm">Log Progress</Button>
            <Button variant="outline" className="flex-1" onClick={onViewLogs} size="sm">View Logs</Button>
          </div>

          {/* ── NEW: Smart RA Button (replaces the old navigate-away button) ── */}
          <RAButton
            task={task}
            raStatus={raStatus}
            onOpen={() => setRaDrawerOpen(true)}
          />

          <Button variant="outline" className="mt-2 w-full gap-2" size="sm" onClick={handleMakeOrder}>
            <PlusCircle className="h-4 w-4" /> Order
          </Button>

          <Button className="mt-2 w-full" variant="secondary" size="sm" onClick={handleCarAction}>
            {effectiveHasBooking ? "See Car Booking" : "Car Booking"}
          </Button>

          <div className="mt-1">{renderBookingStatus()}</div>

          <Button
            variant="ghost" size="icon"
            onClick={() => setShowSubtaskModal(true)}
            className="mt-2 text-muted-foreground hover:text-foreground"
          >
            <PlusCircle className="h-5 w-5" />
          </Button>
        </CardContent>
      </Card>

      {/* ── Dialogs (unchanged) ─────────────────────────────────────────── */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Task</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to delete this task? This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {showSubtaskModal && (
        <AddSubtaskModal open={showSubtaskModal} onClose={() => setShowSubtaskModal(false)} task={task} onSubtaskAdded={() => setShowSubtaskModal(false)} />
      )}

      <TaskProjectDialog open={showProjectInfo} onOpenChange={setShowProjectInfo} projectId={task.project_id} />
      <CustomerDetailsDialog open={showCustomerInfo} onOpenChange={setShowCustomerInfo} customerId={task.customer_id} customerName={task.customer_name} />

      <ViewCarBooking
        open={viewBookingOpen}
        onClose={() => setViewBookingOpen(false)}
        taskId={task.id}
        authHeaders={authHeaders}
        onFoundBooking={() => setOverrideHasBooking(true)}
        onCreateRequest={() => { setViewBookingOpen(false); setBookOpen(true); }}
      />

      <BookingDialog
        open={bookOpen}
        onClose={() => { setBookOpen(false); setOverrideHasBooking(true); }}
        task={task}
        project={null}
        car={null}
      />

      {isAfterSales && (
        <AttachProduct open={attachOpen} onOpenChange={setAttachOpen} taskId={task.id} onAttached={(savedItem) => setLinks((prev) => [...prev, savedItem])} />
      )}

      {/* ── NEW: RA Flow Drawer ─────────────────────────────────────────── */}
      {isRaTask && (
        <RAFlowDrawer
          open={raDrawerOpen}
          onClose={() => setRaDrawerOpen(false)}
          task={task}
          raStatus={raStatus}
          onFlowComplete={() => {
            setRaDrawerOpen(false);
            raStatus.refetch();          // refresh the status pill after completion
          }}
        />
      )}
    </>
  );
});

TaskCard.displayName = "TaskCard";
export default TaskCard;