import React, { useEffect, useState, useRef, useCallback } from "react";
import axios from "axios";
import AfterSalesCard from "./AfterSalesCard";
import AfterSalesCaseForm from "./AfterSalesCaseForm";
import {
  Filter, X, Grid, List, Trash2, Pencil, Plus,
  ChevronDown, ChevronRight, Clock, Calendar, Briefcase, FileText,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "../shadcn_components/input";
import { Textarea } from "../shadcn_components/textarea";
import { Label } from "../shadcn_components/label";
import { Button } from "../shadcn_components/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "../shadcn_components/select";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "../shadcn_components/table";
import { Badge } from "../shadcn_components/badge";
import { useNavigate } from "react-router-dom";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const GLOBAL_AFTER_SALES_ID = 354;

const EMPTY_TASK = {
  team_id:             "16",
  template_id:         "",
  assigned_to_user_id: "",
  start_date:          "",
  end_date:            "",
  status:              "Not Started",
};

/* ─────────────────────────────────────────────────────────────────
   AfterSalesRow — list-view row with expandable task details
───────────────────────────────────────────────────────────────── */
const AfterSalesRow = ({ aftersales, fetchAfterSales }) => {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  /* Edit state */
  const [isEditing,  setIsEditing]  = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [customers,  setCustomers]  = useState([]);
  const [projects,   setProjects]   = useState([]);
  const [editForm,   setEditForm]   = useState({
    customer_id: "",
    project_id:  "",
    description: "",
    start_date:  "",
    end_date:    "",
    status:      "Pending",
  });
  const initialSnapshotRef = useRef(null);

  /* Delete state */
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [loadingCase,       setLoadingCase]       = useState(false);

  /* Add task state */
  const [showAddTask, setShowAddTask] = useState(false);
  const [addingTask,  setAddingTask]  = useState(false);
  const [users,       setUsers]       = useState([]);
  const [templates,   setTemplates]   = useState([]);
  const [newTask,     setNewTask]     = useState({ ...EMPTY_TASK });

  /* Task actions */
  const [loadingTaskId,      setLoadingTaskId]      = useState(null);
  const [deleteConfirmTaskId, setDeleteConfirmTaskId] = useState(null);

  const getStatusVariant = useCallback((status) => {
    const s = status?.toLowerCase() || "";
    if (s.includes("complete") || s.includes("done"))                               return "default";
    if (s.includes("progress") || s.includes("active"))                             return "outline";
    if (s.includes("pending")  || s.includes("waiting") || s.includes("not started")) return "secondary";
    if (s.includes("cancel"))                                                       return "destructive";
    return "secondary";
  }, []);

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

  /* Fetch lookups when editing or adding tasks */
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

  /* Fetch projects by customer */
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

  /* Edit handlers */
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
    setExpanded(true);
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
      if (res.data?.success) { setIsEditing(false); fetchAfterSales(); }
      else toast.error(res.data?.error || "Failed to update after-sales case.");
    } catch (err) {
      console.error(err);
      toast.error("Error updating after-sales case.");
    } finally {
      setSavingEdit(false);
    }
  };

  /* Delete case */
  const handleDeleteCase = async () => {
    setLoadingCase(true);
    try {
      const res = await axios.post(`${BASE_URL}/delete_aftersales.php`, {
        aftersales_id: aftersales.aftersales_id,
      });
      if (res.data.success) fetchAfterSales();
      else toast.error(res.data.error || "Failed to delete after-sales case.");
    } catch (err) {
      console.error(err);
      toast.error("Error deleting after-sales case.");
    } finally {
      setLoadingCase(false);
      setShowDeleteConfirm(false);
    }
  };

  /* Task status change */
  const handleTaskStatusChange = async (taskId, newStatus) => {
    setLoadingTaskId(taskId);
    try {
      const res = await axios.post(`${BASE_URL}/edit_aftersales.php`, {
        aftersales_id: aftersales.aftersales_id,
        task_id: taskId,
        status: newStatus,
      });
      if (res.data.success) fetchAfterSales();
      else toast.error(res.data.error || "Failed to update task status.");
    } catch (err) {
      console.error(err);
      toast.error("Error updating task status.");
    } finally {
      setLoadingTaskId(null);
    }
  };

  /* Delete task */
  const handleDeleteTask = async (taskId) => {
    setLoadingTaskId(taskId);
    try {
      const res = await axios.post(`${BASE_URL}/delete_aftersales.php`, {
        aftersales_id: aftersales.aftersales_id,
        task_id: taskId,
      });
      if (res.data.success) fetchAfterSales();
      else toast.error(res.data.error || "Failed to delete task.");
    } catch (err) {
      console.error(err);
      toast.error("Error deleting task.");
    } finally {
      setLoadingTaskId(null);
      setDeleteConfirmTaskId(null);
    }
  };

  /* Add task */
  const submitAddTask = async () => {
    if (!newTask.team_id)             return toast.error("Select a team.");
    if (!newTask.template_id)         return toast.error("Select a case (template).");
    if (!newTask.assigned_to_user_id) return toast.error("Select an assigned user.");

    setAddingTask(true);
    try {
      const res = await axios.post(`${BASE_URL}/add_aftersales_task.php`, {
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
        fetchAfterSales();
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

  return (
    <>
      {/* ── Main Row ── */}
      <TableRow className="hover:bg-muted/50">
        <TableCell className="w-10">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="h-6 w-6 p-0"
          >
            {expanded
              ? <ChevronDown className="h-4 w-4" />
              : <ChevronRight className="h-4 w-4" />}
          </Button>
        </TableCell>

        <TableCell className="font-medium max-w-[160px]">
          <span className="truncate block" title={aftersales.customer_name}>
            {aftersales.customer_name || "—"}
          </span>
        </TableCell>

        <TableCell className="max-w-[140px]">
          <span className="truncate block" title={aftersales.project_name}>
            {aftersales.project_name || "—"}
          </span>
        </TableCell>

        <TableCell className="text-sm whitespace-nowrap">
          {aftersales.start_date || "Not set"}
        </TableCell>

        <TableCell className="text-sm whitespace-nowrap">
          {aftersales.end_date || "Not set"}
        </TableCell>

        <TableCell>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Clock className="w-4 h-4 shrink-0" />
            {aftersales.tasks?.length || 0}
          </div>
        </TableCell>

        <TableCell>
          <div className="flex items-center gap-1 relative">
            {!isEditing && (
              <Button
                variant="ghost"
                size="sm"
                onClick={startEditing}
                className="h-7 w-7 p-0"
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDeleteConfirm(!showDeleteConfirm)}
              disabled={loadingCase}
              className="h-7 w-7 p-0 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>

            {showDeleteConfirm && (
              <div className="absolute top-full right-0 mt-2 p-4 bg-background border border-destructive/20 rounded-lg shadow-xl z-20 w-56">
                <p className="text-sm font-medium mb-3">Delete this case?</p>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowDeleteConfirm(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleDeleteCase}
                    disabled={loadingCase}
                  >
                    {loadingCase ? "Deleting…" : "Delete"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </TableCell>
      </TableRow>

      {/* ── Expanded Section ── */}
      {expanded && (
        <TableRow>
          <TableCell colSpan={7} className="bg-muted/30 p-6">
            <div className="space-y-5">

              {/* Order Button */}
              <Button
                variant="outline"
                size="sm"
                onClick={handleCreateOrder}
                className="w-full sm:w-auto gap-2"
              >
                <Plus className="w-4 h-4" />
                Order
              </Button>

              {/* ── Edit Mode ── */}
              {isEditing && (
                <div className="space-y-4 pb-4 border-b">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium text-gray-700">Customer</Label>
                      <Select
                        value={editForm.customer_id || undefined}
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

                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium text-gray-700">Project</Label>
                      <Select
                        value={editForm.project_id || undefined}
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

                    <div className="md:col-span-2 space-y-1.5">
                      <Label className="text-sm font-medium text-gray-700">Description</Label>
                      <Textarea
                        value={editForm.description}
                        onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                        className="mt-1 min-h-[72px] text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium text-gray-700">Start Date</Label>
                      <Input
                        type="date"
                        value={editForm.start_date || ""}
                        onChange={(e) => setEditForm((p) => ({ ...p, start_date: e.target.value }))}
                        className="mt-1 text-sm"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium text-gray-700">End Date</Label>
                      <Input
                        type="date"
                        value={editForm.end_date || ""}
                        onChange={(e) => setEditForm((p) => ({ ...p, end_date: e.target.value }))}
                        className="mt-1 text-sm"
                      />
                    </div>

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
                    <Button variant="outline" size="sm" onClick={cancelEditing} disabled={savingEdit}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* ── View Mode Details ── */}
              {!isEditing && (
                <div className="space-y-3">
                  {aftersales.description && (
                    <div className="flex items-start gap-2.5">
                      <FileText className="w-4 h-4 text-purple-600 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Description</p>
                        <p className="text-sm font-medium whitespace-pre-line break-words">
                          {aftersales.description}
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-green-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">Project</p>
                      <p className="text-sm font-medium truncate" title={aftersales.project_name}>
                        {aftersales.project_name || "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Add Task Form ── */}
              {showAddTask && (
                <div className="p-4 rounded-lg border bg-background">
                  <div className="flex justify-between items-center mb-3">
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
              <div className="space-y-3 pt-3 border-t">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Clock className="w-4 h-4" />
                    Tasks ({aftersales.tasks?.length || 0})
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowAddTask((v) => !v)}
                    className="gap-1 h-8"
                  >
                    <Plus className="w-4 h-4" />
                    Add Case
                  </Button>
                </div>

                {aftersales.tasks && aftersales.tasks.length > 0 ? (
                  <div className="space-y-2">
                    {aftersales.tasks.map((task) => (
                      <div
                        key={task.task_id}
                        className="flex items-center justify-between border rounded-lg p-3 bg-background hover:shadow-sm transition-shadow gap-2"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate" title={task.template_name}>
                            {task.template_name || "Unnamed Task"}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 mt-1">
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

                        <div className="flex items-center gap-2 shrink-0 relative">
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

                          {deleteConfirmTaskId === task.task_id && (
                            <div className="absolute top-full right-0 mt-2 bg-background border rounded-lg shadow-lg p-3 z-20 w-48">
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
                  <div className="text-center py-6">
                    <p className="text-sm text-muted-foreground">No tasks assigned</p>
                  </div>
                )}
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
};

/* ─────────────────────────────────────────────────────────────────
   AfterSalesList — main page component
───────────────────────────────────────────────────────────────── */
const AfterSalesList = () => {
  const [aftersales, setAfterSales] = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState("");

  /* Filters & view mode — persisted to localStorage */
  const [customerFilter, setCustomerFilter] = useState(
    () => localStorage.getItem("aftersales.customer") || ""
  );
  const [projectFilter, setProjectFilter] = useState(
    () => localStorage.getItem("aftersales.project") || ""
  );
  const [statusFilter, setStatusFilter] = useState(
    () => localStorage.getItem("aftersales.status") || ""
  );
  const [viewMode, setViewMode] = useState(
    () => localStorage.getItem("aftersales.viewMode") || "grid"
  );

  /* Search input states */
  const [customerQuery, setCustomerQuery] = useState("");
  const [projectQuery,  setProjectQuery]  = useState("");

  const fetchAfterSales = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`${BASE_URL}/get_aftersales.php`);
      setAfterSales(res.data.aftersales || []);
    } catch (err) {
      console.error(err);
      setError("Failed to fetch after-sales tasks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { localStorage.setItem("aftersales.customer", customerFilter); }, [customerFilter]);
  useEffect(() => { localStorage.setItem("aftersales.project",  projectFilter);  }, [projectFilter]);
  useEffect(() => { localStorage.setItem("aftersales.status",   statusFilter);   }, [statusFilter]);
  useEffect(() => { localStorage.setItem("aftersales.viewMode", viewMode);       }, [viewMode]);
  useEffect(() => { fetchAfterSales(); }, []);

  /* Unique options for dropdowns */
  const uniqueCustomers = Array.from(new Set(aftersales.map((a) => a.customer_name))).filter(Boolean).sort();
  const uniqueProjects  = Array.from(new Set(aftersales.map((a) => a.project_name))).filter(Boolean).sort();

  /* Apply filters */
  const filteredAfterSales = aftersales.filter((item) => {
    const matchesCustomer = customerFilter ? item.customer_name === customerFilter          : true;
    const matchesProject  = projectFilter  ? item.project_name  === projectFilter           : true;
    const matchesStatus   = statusFilter   ? (item.status ?? "").toLowerCase() === statusFilter.toLowerCase() : true;
    return matchesCustomer && matchesProject && matchesStatus;
  });

  const hasActiveFilters = customerFilter || projectFilter || (statusFilter && statusFilter !== "all");

  const clearAllFilters = () => {
    setCustomerFilter("");
    setProjectFilter("");
    setStatusFilter("");
    localStorage.removeItem("aftersales.customer");
    localStorage.removeItem("aftersales.project");
    localStorage.removeItem("aftersales.status");
  };

  const renderDropdown = (options, query, onSelect) => {
    const safeQuery = (query ?? "").toLowerCase();
    const filtered  = options
      .filter((o) => typeof o === "string" && o.trim() !== "")
      .filter((o) => o.toLowerCase().includes(safeQuery));

    if (!safeQuery || filtered.length === 0) return null;

    return (
      <ul className="absolute z-10 w-full max-h-48 overflow-auto bg-popover border rounded-md shadow-md mt-1">
        {filtered.map((o) => (
          <li
            key={o}
            onClick={() => onSelect(o)}
            className="px-3 py-2 hover:bg-accent cursor-pointer text-sm"
          >
            {o}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <div className="space-y-6 p-6">

      {/* ── View Toggle ── */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={viewMode === "grid" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("grid")}
            className="gap-2"
          >
            <Grid className="w-4 h-4" />
            <span className="hidden sm:inline">Cards</span>
          </Button>
          <Button
            variant={viewMode === "list" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("list")}
            className="gap-2"
          >
            <List className="w-4 h-4" />
            <span className="hidden sm:inline">List</span>
          </Button>
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-muted-foreground" />
            <span className="font-medium">Filter After Sales</span>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearAllFilters} className="gap-2">
              <X size={14} /> Clear All
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Customer */}
          <div className="space-y-2 relative">
            <label className="block text-sm font-medium">Customer</label>
            <Input
              type="text"
              placeholder="Search customer…"
              value={customerQuery}
              onChange={(e) => setCustomerQuery(e.target.value)}
            />
            {renderDropdown(uniqueCustomers, customerQuery, (c) => {
              setCustomerFilter(c);
              setCustomerQuery("");
            })}
            {customerFilter && (
              <div className="flex items-center gap-2 text-sm mt-1">
                <Badge variant="secondary" className="gap-1">
                  {customerFilter}
                  <button onClick={() => setCustomerFilter("")} className="hover:bg-muted rounded">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              </div>
            )}
          </div>

          {/* Project */}
          <div className="space-y-2 relative">
            <label className="block text-sm font-medium">Project</label>
            <Input
              type="text"
              placeholder="Search project…"
              value={projectQuery}
              onChange={(e) => setProjectQuery(e.target.value)}
            />
            {renderDropdown(uniqueProjects, projectQuery, (p) => {
              setProjectFilter(p);
              setProjectQuery("");
            })}
            {projectFilter && (
              <div className="flex items-center gap-2 text-sm mt-1">
                <Badge variant="secondary" className="gap-1">
                  {projectFilter}
                  <button onClick={() => setProjectFilter("")} className="hover:bg-muted rounded">
                    <X className="w-3 h-3" />
                  </button>
                </Badge>
              </div>
            )}
          </div>

          {/* Status */}
          <div className="space-y-2">
            <label className="block text-sm font-medium">Status</label>
            <Select
              value={statusFilter || "all"}
              onValueChange={(val) => setStatusFilter(val === "all" ? "" : val)}
            >
              <SelectTrigger>
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="In Progress">In Progress</SelectItem>
                <SelectItem value="Completed">Completed</SelectItem>
                <SelectItem value="Cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {hasActiveFilters && (
          <p className="text-sm text-muted-foreground">
            Showing {filteredAfterSales.length} of {aftersales.length} cases
          </p>
        )}
      </div>

      {/* ── Messages ── */}
      {loading && (
        <div className="border rounded-lg p-8 text-center">
          <p className="text-sm text-muted-foreground">Loading…</p>
        </div>
      )}
      {error && (
        <div className="border border-destructive rounded-lg p-4 bg-destructive/10">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* ── Content ── */}
      {!loading && !error && (
        <>
          {viewMode === "grid" ? (
            /*
              Responsive grid:
                • 1 column  on mobile  (< 640 px)
                • 2 columns on tablet  (≥ 640 px)
                • 3 columns on desktop (≥ 1280 px)
              items-start prevents height stretching across siblings.
              Cards in edit mode use data-[editing]:col-span-full to span all columns.
            */
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
              {filteredAfterSales.length > 0 ? (
                filteredAfterSales.map((item) => (
                  <AfterSalesCard
                    key={item.aftersales_id}
                    aftersales={item}
                    onDeleted={fetchAfterSales}
                    onStatusChange={fetchAfterSales}
                  />
                ))
              ) : (
                <div className="col-span-full border rounded-lg p-12 text-center">
                  <p className="text-sm text-muted-foreground">
                    No after-sales cases match the current filters.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10" />
                      <TableHead>Customer</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead>Start</TableHead>
                      <TableHead>End</TableHead>
                      <TableHead>Tasks</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAfterSales.length > 0 ? (
                      filteredAfterSales.map((item) => (
                        <AfterSalesRow
                          key={item.aftersales_id}
                          aftersales={item}
                          fetchAfterSales={fetchAfterSales}
                        />
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                          No cases match the filters.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AfterSalesList;