import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { User, Briefcase, Calendar, Trash2, Pencil, X, Save, Plus, FileText, Clock } from "lucide-react";
import axios from "axios";
import AfterSalesCaseForm from "./AfterSalesCaseForm";
import { Button } from "../shadcn_components/button";
import { Badge } from "../shadcn_components/badge";
import { Input } from "../shadcn_components/input";
import { Textarea } from "../shadcn_components/textarea";
import { Label } from "../shadcn_components/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "../shadcn_components/card";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "../shadcn_components/select";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const GLOBAL_AFTER_SALES_ID = 354;

const EMPTY_TASK = {
  team_id: "16",
  template_id: "",
  assigned_to_user_id: "",
  start_date: "",
  end_date: "",
  status: "Not Started",
};

/* ─────────────────────────────────────────────────────────────────
   DescriptionCell — collapses long descriptions with show more/less
───────────────────────────────────────────────────────────────── */
function DescriptionCell({ text }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > 120;

  return (
    <div className="flex items-start gap-2.5">
      <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-purple-100 text-purple-600 shrink-0">
        <FileText className="w-3.5 h-3.5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground mb-0.5">Description</p>
        <p
          className={`text-sm font-medium break-words ${
            !expanded && isLong ? "line-clamp-2" : ""
          }`}
        >
          {text}
        </p>
        {isLong && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-xs text-primary mt-0.5 hover:underline focus:outline-none"
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   Main AfterSalesCard
───────────────────────────────────────────────────────────────── */
const AfterSalesCard = ({ aftersales, onDeleted, onStatusChange }) => {
  const [loadingCase,   setLoadingCase]   = useState(false);
  const [loadingTaskId, setLoadingTaskId] = useState(null);

  const [showDeleteConfirm,  setShowDeleteConfirm]  = useState(false);
  const [deleteConfirmTaskId, setDeleteConfirmTaskId] = useState(null);
  const navigate = useNavigate();

  const handleCreateOrder = () => {
    navigate("/inventory", {
      state: {
        tab:          "products",
        orderType:    "AFTER_SALES",
        aftersalesId: aftersales.aftersales_id,
        projectId:    aftersales.project_id,
        projectName:  aftersales.project_name,
      },
    });
  };

  /* ── Edit mode ── */
  const [isEditing,  setIsEditing]  = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const [customers,  setCustomers]  = useState([]);
  const [projects,   setProjects]   = useState([]);
  const [users,      setUsers]      = useState([]);
  const [templates,  setTemplates]  = useState([]);

  const [editForm, setEditForm] = useState({
    customer_id: "",
    project_id:  "",
    description: "",
    start_date:  "",
    end_date:    "",
    status:      "Pending",
  });

  const initialSnapshotRef = useRef(null);

  /* ── Add task ── */
  const [showAddTask, setShowAddTask] = useState(false);
  const [addingTask,  setAddingTask]  = useState(false);
  const [newTask,     setNewTask]     = useState({ ...EMPTY_TASK });

  /* ── Status styles ── */
  const getStatusVariant = useCallback((status) => {
    const s = status?.toLowerCase() || "";
    if (s.includes("complete") || s.includes("done"))                             return "default";
    if (s.includes("progress") || s.includes("active"))                           return "outline";
    if (s.includes("pending")  || s.includes("waiting") || s.includes("not started")) return "secondary";
    if (s.includes("cancel"))                                                     return "destructive";
    return "secondary";
  }, []);

  /* ── Lookups: fetch only when needed ── */
  useEffect(() => {
    if (!isEditing && !showAddTask) return;
    let cancelled = false;

    (async () => {
      try {
        const [custRes, usersRes, tempRes] = await Promise.all([
          axios.get(`${BASE_URL}/get_customers.php`),
          axios.get(`${BASE_URL}/get_users.php`),
          axios.get(`${BASE_URL}/get_task_templates.php`),
        ]);
        if (cancelled) return;
        setCustomers(Array.isArray(custRes.data) ? custRes.data : []);
        setUsers(usersRes.data?.users || []);
        setTemplates(tempRes.data?.templates || []);
      } catch (err) {
        console.error("Lookup fetch error:", err);
      }
    })();

    return () => { cancelled = true; };
  }, [isEditing, showAddTask]);

  /* ── Projects by customer (edit only) ── */
  const prevCustomerIdRef = useRef("");
  useEffect(() => {
    if (!isEditing) return;

    if (prevCustomerIdRef.current && prevCustomerIdRef.current !== editForm.customer_id) {
      setEditForm((prev) => ({ ...prev, project_id: "" }));
    }
    prevCustomerIdRef.current = editForm.customer_id;

    if (!editForm.customer_id) { setProjects([]); return; }

    const controller = new AbortController();

    (async () => {
      try {
        const res = await axios.get(`${BASE_URL}/get_projects_by_customers.php`, {
          params: { customer_id: editForm.customer_id },
          signal: controller.signal,
        });
        const list = Array.isArray(res.data) ? res.data : [];
        const GLOBAL_ITEM = { id: GLOBAL_AFTER_SALES_ID, name: "After Sales", customer_name: "All Customers" };
        const merged = list.some((p) => String(p.id) === String(GLOBAL_AFTER_SALES_ID))
          ? list
          : [GLOBAL_ITEM, ...list];
        setProjects(merged);
      } catch (err) {
        if (err?.name !== "CanceledError") { console.error("Projects fetch error:", err); setProjects([]); }
      }
    })();

    return () => controller.abort();
  }, [isEditing, editForm.customer_id]);

  /* ── Edit handlers ── */
  const startEditing = () => {
    const snapshot = {
      customer_id: aftersales.customer_id ? String(aftersales.customer_id) : "",
      project_id:  aftersales.project_id  ? String(aftersales.project_id)  : "",
      description: aftersales.description || "",
      start_date:  aftersales.start_date  || "",
      end_date:    aftersales.end_date    || "",
      status:      aftersales.status      || "Pending",
    };
    initialSnapshotRef.current = snapshot;
    setEditForm(snapshot);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    if (initialSnapshotRef.current) setEditForm(initialSnapshotRef.current);
    setIsEditing(false);
  };

  const saveEditing = async () => {
    setSavingEdit(true);
    try {
      const payload = {
        aftersales_id: aftersales.aftersales_id,
        customer_id:   editForm.customer_id ? Number(editForm.customer_id) : null,
        project_id:    editForm.project_id  ? Number(editForm.project_id)  : null,
        description:   editForm.description ?? "",
        start_date:    editForm.start_date  || null,
        end_date:      editForm.end_date    || null,
        status:        editForm.status      || "Pending",
      };
      const res = await axios.post(`${BASE_URL}/update_aftersales_case.php`, payload);
      if (res.data?.success) { setIsEditing(false); onStatusChange?.(); }
      else toast.error(res.data?.error || "Failed to update after-sales case.");
    } catch (err) {
      console.error(err);
      toast.error("Error updating after-sales case.");
    } finally {
      setSavingEdit(false);
    }
  };

  /* ── Delete case ── */
  const handleDeleteCase = async () => {
    setLoadingCase(true);
    try {
      const res = await axios.post(`${BASE_URL}/delete_aftersales.php`, {
        aftersales_id: aftersales.aftersales_id,
      });
      if (res.data.success) onDeleted?.();
      else toast.error(res.data.error || "Failed to delete after-sales case.");
    } catch (err) {
      console.error(err);
      toast.error("Error deleting after-sales case.");
    } finally {
      setLoadingCase(false);
      setShowDeleteConfirm(false);
    }
  };

  /* ── Task status change ── */
  const handleTaskStatusChange = async (taskId, newStatus) => {
    setLoadingTaskId(taskId);
    try {
      const res = await axios.post(`${BASE_URL}/edit_aftersales.php`, {
        aftersales_id: aftersales.aftersales_id,
        task_id: taskId,
        status: newStatus,
      });
      if (res.data.success) onStatusChange?.();
      else toast.error(res.data.error || "Failed to update task status.");
    } catch (err) {
      console.error(err);
      toast.error("Error updating task status.");
    } finally {
      setLoadingTaskId(null);
    }
  };

  /* ── Delete task ── */
  const handleDeleteTask = async (taskId) => {
    setLoadingTaskId(taskId);
    try {
      const res = await axios.post(`${BASE_URL}/delete_aftersales.php`, {
        aftersales_id: aftersales.aftersales_id,
        task_id: taskId,
      });
      if (res.data.success) onDeleted?.();
      else toast.error(res.data.error || "Failed to delete task.");
    } catch (err) {
      console.error(err);
      toast.error("Error deleting task.");
    } finally {
      setLoadingTaskId(null);
      setDeleteConfirmTaskId(null);
    }
  };

  /* ── Add task ── */
  const submitAddTask = async () => {
    if (!newTask.team_id)              return toast.error("Select a team.");
    if (!newTask.template_id)          return toast.error("Select a case (template).");
    if (!newTask.assigned_to_user_id)  return toast.error("Select an assigned user.");

    setAddingTask(true);
    try {
      const res = await axios.post(`${BASE_URL}/AfterSales/add_aftersales_task.php`, {
        aftersales_id:       aftersales.aftersales_id,
        team_id:             Number(newTask.team_id),
        template_id:         Number(newTask.template_id),
        assigned_to_user_id: Number(newTask.assigned_to_user_id),
        start_date:          newTask.start_date || null,
        end_date:            newTask.end_date   || null,
        status:              newTask.status     || "Not Started",
        description:         aftersales.description || "",
      });
      if (res.data?.success) {
        setShowAddTask(false);
        setNewTask({ ...EMPTY_TASK });
        onStatusChange?.();
      } else {
        toast.error(res.data?.error || "Failed to add case task.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error adding case task.");
    } finally {
      setAddingTask(false);
    }
  };

  const closeAddTask = () => { setShowAddTask(false); setNewTask({ ...EMPTY_TASK }); };

  /* ── Render ── */
  return (
    <Card
      data-editing={isEditing || undefined}
      className="group hover:shadow-lg transition-all duration-200 border hover:border-primary/50 h-full flex flex-col bg-accent/30 hover:bg-accent/50 data-[editing]:col-span-full"
    >
      {/* ── Header ── */}
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0 space-y-1.5">
            {/* Customer name — clamped to 2 lines, full name on hover */}
            <CardTitle
              className="text-base font-bold group-hover:text-primary transition-colors leading-tight line-clamp-2"
              title={aftersales.customer_name}
            >
              {aftersales.customer_name || "After-Sales Case"}
            </CardTitle>

            <Badge
              variant={getStatusVariant(aftersales.status)}
              className={`font-medium border-2 border-black text-xs ${
                aftersales.status?.toLowerCase() === "pending"
                  ? "bg-slate-700 text-white hover:bg-slate-800"
                  : ""
              }`}
            >
              {aftersales.status}
            </Badge>
          </div>

          <div className="flex gap-1 shrink-0">
            {!isEditing && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 hover:bg-background"
                onClick={startEditing}
                aria-label="Edit After-Sales"
              >
                <Pencil size={15} />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 hover:bg-background text-destructive hover:text-destructive"
              onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
              disabled={loadingCase}
              aria-label="Delete"
            >
              <Trash2 size={15} />
            </Button>
          </div>
        </div>

        {/* Order Button */}
        <div className="mt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCreateOrder}
            className="w-full gap-2 font-medium hover:bg-background"
          >
            <Plus className="w-4 h-4" />
            Order
          </Button>
        </div>

        {/* Delete Confirmation */}
        {showDeleteConfirm && (
          <div className="mt-2 p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
            <p className="text-sm font-medium mb-2.5">Delete this case?</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleDeleteCase}
                disabled={loadingCase}
                className="flex-1"
              >
                {loadingCase ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        )}
      </CardHeader>

      <CardContent className="flex-1 flex flex-col gap-3 pt-0">

        {/* ── Description (View Mode) — collapsible ── */}
        {aftersales.description && !isEditing && (
          <DescriptionCell text={aftersales.description} />
        )}

        {/* ── Edit Mode Fields ── */}
        {isEditing && (
          <div className="space-y-3 pb-3 border-b">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Customer */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">Customer</Label>
                <Select
                  value={editForm.customer_id}
                  onValueChange={(val) => setEditForm((p) => ({ ...p, customer_id: val }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Project */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">Project</Label>
                <Select
                  value={editForm.project_id}
                  onValueChange={(val) => setEditForm((p) => ({ ...p, project_id: val }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Description */}
              <div className="md:col-span-2 space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">Description</Label>
                <Textarea
                  value={editForm.description}
                  onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                  className="mt-1 min-h-[72px] text-sm"
                />
              </div>

              {/* Start Date */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">Start Date</Label>
                <Input
                  type="date"
                  value={editForm.start_date || ""}
                  onChange={(e) => setEditForm((p) => ({ ...p, start_date: e.target.value }))}
                  className="mt-1 text-sm"
                />
              </div>

              {/* End Date */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">End Date</Label>
                <Input
                  type="date"
                  value={editForm.end_date || ""}
                  onChange={(e) => setEditForm((p) => ({ ...p, end_date: e.target.value }))}
                  className="mt-1 text-sm"
                />
              </div>

              {/* Status */}
              <div className="md:col-span-2 space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">Status</Label>
                <Select
                  value={editForm.status}
                  onValueChange={(val) => setEditForm((p) => ({ ...p, status: val }))}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Completed">Completed</SelectItem>
                    <SelectItem value="Cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <Button onClick={saveEditing} disabled={savingEdit} size="sm">
                {savingEdit ? "Saving…" : "Save"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={cancelEditing}
                disabled={savingEdit}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* ── Case Details (View Mode) ── */}
        {!isEditing && (
          <div className="space-y-2.5">
            {/* Project */}
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-green-100 text-green-600 shrink-0">
                <Briefcase className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground mb-0.5">Project</p>
                <p className="text-sm font-medium truncate" title={aftersales.project_name}>
                  {aftersales.project_name || "—"}
                </p>
              </div>
            </div>

            {/* Duration */}
            {(aftersales.start_date || aftersales.end_date) && (
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-100 text-blue-600 shrink-0">
                  <Calendar className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground mb-0.5">Duration</p>
                  <p className="text-sm font-medium">
                    {aftersales.start_date || "—"}
                    {aftersales.end_date ? ` → ${aftersales.end_date}` : ""}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Add Task Form ── */}
        {showAddTask && (
          <div className="mt-2 p-3 rounded-lg border bg-muted">
            <div className="flex justify-between items-center mb-2.5">
              <h3 className="font-semibold text-sm">New Case</h3>
              <Button variant="ghost" size="sm" onClick={closeAddTask} className="h-7 w-7 p-0">
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-3">
              <AfterSalesCaseForm
                value={newTask}
                onChange={setNewTask}
                users={users}
                templates={templates}
                showRemove={false}
              />
              <Button onClick={submitAddTask} disabled={addingTask} className="w-full" size="sm">
                {addingTask ? "Adding…" : "Add Case"}
              </Button>
            </div>
          </div>
        )}

        {/* ── Tasks Section ── */}
        <div className="mt-auto pt-3 border-t space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Clock className="w-4 h-4" />
              Tasks ({aftersales.tasks?.length || 0})
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAddTask((v) => !v)}
              className="gap-1 h-7 text-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Case
            </Button>
          </div>

          {aftersales.tasks && aftersales.tasks.length > 0 ? (
            /* Capped height — scrollable beyond ~4 tasks */
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5 scrollbar-thin">
              {aftersales.tasks.map((task) => (
                <div
                  key={task.task_id}
                  className="flex items-center justify-between border rounded-lg px-3 py-2 hover:shadow-sm transition-shadow gap-2"
                >
                  <div className="flex-1 min-w-0">
                    <p
                      className="text-sm font-medium truncate"
                      title={task.template_name}
                    >
                      {task.template_name || "Unnamed Task"}
                    </p>
                    {/* flex-wrap keeps assignee + date from overflowing narrow cards */}
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <span className="text-xs text-muted-foreground truncate">
                        {task.assigned_to_username || "Unassigned"}
                      </span>
                      {(task.status_changed_at || task.end_date) && (
                        <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                          <Calendar className="w-3 h-3" />
                          {task.status_changed_at || task.end_date}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Select
                      value={task.status}
                      onValueChange={(val) => handleTaskStatusChange(task.task_id, val)}
                      disabled={loadingTaskId === task.task_id}
                    >
                      <SelectTrigger className="w-auto h-auto p-0 border-0 hover:bg-transparent">
                        <Badge
                          variant={getStatusVariant(task.status)}
                          className="font-medium cursor-pointer text-xs"
                        >
                          {task.status}
                        </Badge>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Not Started">Not Started</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Completed">Completed</SelectItem>
                      </SelectContent>
                    </Select>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() =>
                        setDeleteConfirmTaskId(
                          deleteConfirmTaskId === task.task_id ? null : task.task_id
                        )
                      }
                      disabled={loadingTaskId === task.task_id}
                    >
                      <Trash2 size={14} />
                    </Button>

                    {/* Delete Task Confirmation */}
                    {deleteConfirmTaskId === task.task_id && (
                      <div className="absolute right-0 mt-2 bg-background border rounded-lg shadow-lg p-3 z-10 w-48">
                        <p className="text-sm font-medium mb-2">Delete task?</p>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeleteConfirmTaskId(null)}
                            className="flex-1"
                          >
                            Cancel
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteTask(task.task_id)}
                            disabled={loadingTaskId === task.task_id}
                            className="flex-1"
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-5">
              <p className="text-sm text-muted-foreground">No tasks assigned</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default AfterSalesCard;