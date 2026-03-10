import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Badge } from "@/components/ui/shadcn_components/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/shadcn_components/popover";
import { useAuth } from "@/hooks/useAuth";
import {
  Filter,
  X,
  RefreshCcw,
  List,
  LayoutList,
  Package,
  Calendar,
  User,
  Building2,
  FolderOpen,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Hash,
  ChevronDown,
} from "lucide-react";
import ProjectOrderReport from "./ProjectOrderReport";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

/* ========================
   FETCH HELPERS
======================== */
async function jsonFetch(url, { signal } = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }
  return data;
}

async function jsonPost(url, body, headers = {}, { signal } = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    credentials: "include",
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }
  return data;
}

function dateOnlyStr(dt) {
  return dt ? String(dt).slice(0, 10) : "";
}

function getStatusVariant(status) {
  switch (status?.toLowerCase()) {
    case "completed":
      return "default";
    case "pending":
      return "secondary";
    case "cancelled":
      return "destructive";
    default:
      return "outline";
  }
}

function getOrderTypeColor(type) {
  switch (type?.toUpperCase()) {
    case "PROJECT":
      return "bg-blue-100 text-blue-700 border-blue-200";
    case "DISTRIBUTION":
      return "bg-green-100 text-green-700 border-green-200";
    case "AFTER_SALES":
      return "bg-amber-100 text-amber-700 border-amber-200";
    default:
      return "bg-gray-100 text-gray-700 border-gray-200";
  }
}

/* ======================================================
   INLINE ORDER ITEMS (lazy)
====================================================== */
function ItemStatusDot({ status }) {
  const s = String(status || "").toUpperCase();

  const color =
    s === "READY"
      ? "bg-emerald-500"
      : s === "REQUESTED"
      ? "bg-slate-300"
      : s === "REJECTED" || s === "CANCELLED"
      ? "bg-rose-500"
      : s === "ISSUED" || s === "PARTIAL"
      ? "bg-blue-500"
      : "bg-slate-300";

  const label =
    s === "READY"
      ? "Ready for pickup"
      : s === "REQUESTED"
      ? "Requested"
      : s;

  return (
    <span
      title={label}
      className={`ml-2 inline-block h-2.5 w-2.5 rounded-full ${color}`}
    />
  );
}

function CableAllocationsView({ allocations }) {
  if (!Array.isArray(allocations) || allocations.length === 0) return null;

  return (
    <div className="mt-1 rounded-md border bg-slate-50 px-2 py-1 text-xs space-y-0.5">
      <div className="font-medium text-slate-600">Cable pieces:</div>
      {allocations.map((a) => (
        <div key={a.allocation_id} className="flex justify-between">
          <span>Piece</span>
          <span className="font-medium">{a.requested_m} m</span>
        </div>
      ))}
    </div>
  );
}

function InlineOrderItems({ orderId, cache, setCache, onNavigate }) {
  const entry = cache.get(orderId) || { status: "idle", items: [], error: "" };

  const load = async () => {
    if (entry.status === "loading") return;

    const controller = new AbortController();
    setCache((prev) => {
      const next = new Map(prev);
      next.set(orderId, { ...entry, status: "loading", error: "", controller });
      return next;
    });

    try {
      const data = await jsonFetch(
        `${BASE_URL}/get_order.php?order_id=${orderId}`,
        { signal: controller.signal }
      );

      setCache((prev) => {
        const next = new Map(prev);
        next.set(orderId, { status: "ready", items: data.items || [], error: "" });
        return next;
      });
    } catch (e) {
      if (e?.name === "AbortError") return;
      setCache((prev) => {
        const next = new Map(prev);
        next.set(orderId, { status: "error", items: [], error: e.message || "Failed" });
        return next;
      });
    }
  };

  const calc = useMemo(() => {
    const items = entry.items || [];
    return items.map((l) => {
      const requested = Number(l.quantity ?? 0);

      const given = l.is_cable
        ? (l.cable_allocations || []).reduce((s, a) => s + Number(a.issued_m || 0), 0)
        : Number(l.issued_qty ?? 0);

      const returned = l.is_cable
        ? (l.cable_allocations || []).reduce((s, a) => s + Number(a.returned_m || 0), 0)
        : Number(l.returned_qty ?? 0);

      const effectiveGiven = given - returned;
      const remaining = Math.max(0, Number((requested - effectiveGiven).toFixed(6)));

      return {
        ...l,
        requested,
        given,
        returned,
        effectiveGiven,
        remaining,
        isUnderIssued: effectiveGiven < requested,
        isOverIssued: effectiveGiven > requested,
      };
    });
  }, [entry.items]);

  if (entry.status === "idle") {
    return (
      <div className="mt-3 border-t pt-3 flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Items not loaded</span>
        <Button size="sm" variant="outline" onClick={load}>
          Load items
        </Button>
      </div>
    );
  }

  if (entry.status === "loading") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-3">
        <RefreshCcw className="w-3 h-3 animate-spin" />
        Loading items...
      </div>
    );
  }

  if (entry.status === "error") {
    return (
      <div className="mt-3 border-t pt-3 flex items-center justify-between">
        <span className="text-sm text-destructive">{entry.error || "Failed to load items"}</span>
        <Button size="sm" variant="outline" onClick={load}>
          Retry
        </Button>
      </div>
    );
  }

  if (calc.length === 0) {
    return (
      <div className="text-sm text-muted-foreground py-3 text-center bg-slate-50 rounded mt-3">
        No items in this order
      </div>
    );
  }

  return (
    <div className="mt-3 border-t pt-3">
      <div className="border rounded-lg overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-12 text-center">#</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="w-24 text-center">Requested</TableHead>
              <TableHead className="w-24 text-center">Given</TableHead>
              <TableHead className="w-24 text-center">Returned</TableHead>
              <TableHead className="w-24 text-center">Remaining</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {calc.map((item, idx) => (
              <React.Fragment key={item.id ?? idx}>
                <TableRow className="hover:bg-slate-50/50">
                  <TableCell className="text-center font-semibold text-slate-600">
                    {idx + 1}
                  </TableCell>

                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {item.product_name || item.name}
                        </span>
                        <ItemStatusDot status={item.status} />
                      </div>

                      {typeof item.available !== "undefined" && (
                        <div className="text-xs text-muted-foreground">
                          In stock:{" "}
                          <span className="font-medium">{item.available}</span>
                        </div>
                      )}

                      {item.is_cable && (
                        <CableAllocationsView allocations={item.cable_allocations} />
                      )}

                      {item.isOverIssued && (
                        <div className="text-xs text-amber-600 font-medium">
                          ⚠️ Over-issued by{" "}
                          {(item.effectiveGiven - item.requested).toFixed(2)}
                        </div>
                      )}
                      {item.isUnderIssued && item.effectiveGiven > 0 && (
                        <div className="text-xs text-blue-600 font-medium">
                          ℹ️ Partially fulfilled
                        </div>
                      )}
                    </div>
                  </TableCell>

                  <TableCell className="text-center font-semibold tabular-nums">
                    {item.requested}
                  </TableCell>
                  <TableCell className="text-center font-semibold tabular-nums">
                    {item.given}
                  </TableCell>
                  <TableCell className="text-center font-semibold tabular-nums">
                    {item.returned}
                  </TableCell>
                  <TableCell className="text-center font-semibold tabular-nums">
                    <span className={item.remaining > 0 ? "text-amber-600" : "text-emerald-600"}>
                      {item.remaining}
                    </span>
                  </TableCell>
                </TableRow>

                {item.notes && item.notes.trim() && (
                  <TableRow className="bg-slate-50">
                    <TableCell colSpan={6} className="text-sm py-2">
                      <span className="font-medium text-slate-600">Note: </span>
                      <span className="text-slate-700">{item.notes}</span>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>{calc.length} item{calc.length !== 1 ? "s" : ""} total</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 text-xs"
          onClick={(e) => {
            e.stopPropagation();
            onNavigate();
          }}
        >
          View Full Details
          <ExternalLink className="w-3 h-3" />
        </Button>
      </div>
    </div>
  );
}

/* ======================================================
   MAIN COMPONENT
====================================================== */
export default function OrdersPanel() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAdmin, teamIds = [], authHeaders } = useAuth();
  const [, startTransition] = useTransition();

  const projectIdFromContext = location.state?.projectId || null;
  const projectNameFromContext = location.state?.projectName || "";
  const initialViewFromContext = location.state?.initialView || "list";

  // URL -> initial states
  const initial = useMemo(() => {
    const get = (k) => searchParams.get(k) || "";
    return {
      viewMode: get("view") || initialViewFromContext,
      status: get("status"),
      username: get("username"),
      until: get("until"),
      order_type: get("order_type"),
      projectFilter: get("project_name"),
      customer_id: get("customer_id"),
      order_id: get("order_id"),
      page: Number(get("page") || 1),
      pageSize: Number(get("page_size") || 50),
    };
  }, []);

  /* ================= STATE ================= */
  const [status, setStatus] = useState(initial.status);
  const [username, setUsername] = useState(initial.username);
  const [projectFilter, setProjectFilter] = useState(initial.projectFilter);
  const [untilDate, setUntilDate] = useState(initial.until);
  const [orderType, setOrderType] = useState(initial.order_type);
  const [customerFilter, setCustomerFilter] = useState(initial.customer_id);
  const [orderIdFilter, setOrderIdFilter] = useState(initial.order_id);

  const [allOrders, setAllOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastFetchTime, setLastFetchTime] = useState(null);

  const [viewMode, setViewMode] = useState(initial.viewMode);
  const [page, setPage] = useState(initial.page);
  const [pageSize, setPageSize] = useState(initial.pageSize);

  const [selectedProjectId, setSelectedProjectId] = useState(projectIdFromContext);
  const [selectedProjectName, setSelectedProjectName] = useState(projectNameFromContext);

  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);

  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);

  const [orderItemsCache, setOrderItemsCache] = useState(() => new Map());

  const abortRef = useRef(null);

  const hasActiveFilters =
    status || username || untilDate || orderType || customerFilter || projectFilter || orderIdFilter;

  const clearFilters = () => {
    setStatus("");
    setUsername("");
    setUntilDate("");
    setOrderType("");
    setCustomerFilter("");
    setProjectFilter("");
    setOrderIdFilter("");
    setPage(1);
  };

  /* ================= LOAD PROJECTS AND CUSTOMERS ================= */
  async function loadProjects() {
    setProjectsLoading(true);
    try {
      const data = await jsonPost(
        `${BASE_URL}/get_projects.php`,
        { teamIds, isAdmin },
        authHeaders
      );
      const raw = Array.isArray(data) ? data : data.projects || [];

      const normalized = raw
        .map((p) => ({
          id: p.id ?? p.project_id ?? p.ID,
          name: p.name ?? p.project_name ?? p.title ?? "",
        }))
        .filter((p) => p.name)
        .sort((a, b) => a.name.localeCompare(b.name));

      setProjects(normalized);
    } catch (e) {
      console.error("Failed to load projects:", e);
      setProjects([]);
    } finally {
      setProjectsLoading(false);
    }
  }

  async function loadCustomers() {
    setCustomersLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/get_customers.php`, {
        credentials: "include",
      });
      const data = await res.json();

      const normalized = Array.isArray(data)
        ? data
            .map((c) => ({ id: c.id, name: c.name }))
            .filter((c) => c.name)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [];

      setCustomers(normalized);
    } catch (e) {
      console.error("Failed to load customers:", e);
      setCustomers([]);
    } finally {
      setCustomersLoading(false);
    }
  }

  /* ================= LOAD ALL ORDERS (ONCE) ================= */
  async function loadAllOrders({ force = false } = {}) {
    if (viewMode === "report") return;

    if (!force && allOrders.length > 0 && lastFetchTime) {
      const minutesSinceLoad = (Date.now() - lastFetchTime) / 1000 / 60;
      if (minutesSinceLoad < 2) return;
    }

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: "1",
        page_size: "10000",
        include_total: "0",
      });

      if (projectIdFromContext) {
        params.set("project_id", String(projectIdFromContext));
      }

      const data = await jsonFetch(
        `${BASE_URL}/list_orders.php?${params.toString()}`,
        { signal: controller.signal }
      );

      setAllOrders(data.items || []);
      setLastFetchTime(Date.now());
    } catch (e) {
      if (e?.name === "AbortError") return;
      setError(e.message || "Failed to load orders");
      setAllOrders([]);
    } finally {
      setLoading(false);
    }
  }

  /* ================= INSTANT CLIENT-SIDE FILTERING ================= */
  const effectiveProjectId = useMemo(() => {
    if (projectIdFromContext) return projectIdFromContext;
    if (!projectFilter) return 0;
    const p = projects.find((x) => x.name === projectFilter);
    return p ? Number(p.id) : 0;
  }, [projectIdFromContext, projectFilter, projects]);

  const filteredOrders = useMemo(() => {
    let result = allOrders;

    // Order ID filter (prefix match so typing "12" shows #12, #120, #1234…)
    if (orderIdFilter) {
      result = result.filter((o) => String(o.id).startsWith(orderIdFilter.trim()));
    }

    // Status filter
    if (status) {
      result = result.filter((o) =>
        String(o.status || "").toLowerCase() === status.toLowerCase()
      );
    }

    // Username filter (partial match, case-insensitive)
    if (username) {
      const searchLower = username.toLowerCase();
      result = result.filter((o) =>
        String(o.username || "").toLowerCase().includes(searchLower)
      );
    }

    // Order type filter
    if (orderType) {
      result = result.filter((o) => o.order_type === orderType);
    }

    // Project filter
    if (effectiveProjectId > 0) {
      result = result.filter((o) => Number(o.project_id) === effectiveProjectId);
    }

    // ✅ FIXED: customer_id is now a unified field returned by the API for ALL
    // order types (PROJECT, DISTRIBUTION, AFTER_SALES). A simple numeric
    // comparison is all that's needed — no per-type branching required.
    if (customerFilter) {
      const custId = Number(customerFilter);
      result = result.filter((o) => Number(o.customer_id) === custId);
    }

    // Date filter (until date)
    if (untilDate) {
      result = result.filter((o) => dateOnlyStr(o.order_date) <= untilDate);
    }

    return result;
  }, [allOrders, orderIdFilter, status, username, orderType, effectiveProjectId, customerFilter, untilDate]);

  // Pagination (client-side slice)
  const paginatedOrders = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, page, pageSize]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize);

  /* ================= Filter → URL (persistence) ================= */
  useEffect(() => {
    const next = new URLSearchParams(searchParams);

    const setOrDel = (k, v) => {
      if (v === "" || v == null) next.delete(k);
      else next.set(k, String(v));
    };

    setOrDel("view", viewMode);
    setOrDel("status", status);
    setOrDel("username", username);
    setOrDel("until", untilDate);
    setOrDel("order_type", orderType);
    setOrDel("project_name", projectFilter);
    setOrDel("customer_id", customerFilter);
    setOrDel("order_id", orderIdFilter);
    setOrDel("page", page);
    setOrDel("page_size", pageSize);

    setSearchParams(next, { replace: true });
  }, [viewMode, status, username, untilDate, orderType, projectFilter, customerFilter, orderIdFilter, page, pageSize]);

  /* ================= EFFECTS ================= */
  useEffect(() => {
    loadProjects();
    loadCustomers();
    loadAllOrders();
  }, []);

  useEffect(() => {
    if (viewMode !== "report") {
      if (allOrders.length === 0 && !loading) {
        loadAllOrders();
      }
    }
  }, [viewMode]);

  const setView = (mode) => {
    startTransition(() => {
      setViewMode(mode);
    });
  };

  const fromRow = filteredOrders.length ? (page - 1) * pageSize + 1 : 0;
  const toRow = Math.min((page - 1) * pageSize + pageSize, filteredOrders.length);

  /* ================= JSX ================= */
  return (
    <div className="space-y-6 p-6">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">Orders</h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            {allOrders.length > 0
              ? `${allOrders.length.toLocaleString()} orders loaded`
              : "Manage and track all orders"}
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={viewMode === "list" ? "default" : "outline"}
            onClick={() => setView("list")}
            className="gap-2"
          >
            <List size={16} />
            List
          </Button>
          <Button
            size="sm"
            variant={viewMode === "expanded" ? "default" : "outline"}
            onClick={() => setView("expanded")}
            className="gap-2"
          >
            <LayoutList size={16} />
            Expanded
          </Button>
          <Button
            size="sm"
            variant={viewMode === "report" ? "default" : "outline"}
            onClick={() => setView("report")}
            className="gap-2"
          >
            <FolderOpen size={16} />
            Report
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => loadAllOrders({ force: true })}
            disabled={loading || viewMode === "report"}
            className="gap-2"
          >
            <RefreshCcw size={16} className={loading ? "animate-spin" : ""} />
            Reload
          </Button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-muted-foreground" />
            <span className="font-medium">Filters</span>
            {hasActiveFilters && (
              <Badge variant="outline" className="text-xs">
                {filteredOrders.length} results
              </Badge>
            )}
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-2">
              <X size={14} />
              Clear All
            </Button>
          )}
        </div>

        {/* ROW 1: compact filters — ID, Type, Status, User, Date */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* ORDER ID */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Hash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Order ID"
                value={orderIdFilter}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, "");
                  setOrderIdFilter(val);
                  setPage(1);
                }}
                className="pl-10"
              />
            </div>
            {orderIdFilter && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => { setOrderIdFilter(""); setPage(1); }}
                title="Clear ID filter"
              >
                <X size={16} />
              </Button>
            )}
          </div>

          {/* ORDER TYPE */}
          <Select
            value={orderType || "ALL"}
            onValueChange={(v) => {
              setOrderType(v === "ALL" ? "" : v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Order type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Types</SelectItem>
              <SelectItem value="PROJECT">Project</SelectItem>
              <SelectItem value="DISTRIBUTION">Distribution</SelectItem>
              <SelectItem value="AFTER_SALES">After Sales</SelectItem>
            </SelectContent>
          </Select>

          {/* STATUS */}
          <Select
            value={status || "ALL"}
            onValueChange={(v) => {
              setStatus(v === "ALL" ? "" : v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Status</SelectItem>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="Completed">Completed</SelectItem>
              <SelectItem value="Cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          {/* USERNAME */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="User"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setPage(1);
                }}
                className="pl-10"
              />
            </div>
            {username && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setUsername("");
                  setPage(1);
                }}
                title="Clear user filter"
              >
                <X size={16} />
              </Button>
            )}
          </div>

          {/* UNTIL DATE */}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="date"
              value={untilDate}
              onChange={(e) => {
                setUntilDate(e.target.value);
                setPage(1);
              }}
              className="pl-10"
            />
          </div>
        </div>

        {/* ROW 2: wide filters — Project and Customer, each take half the width */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* PROJECT */}
          <div className="flex gap-2">
            <Popover open={projectOpen} onOpenChange={setProjectOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="flex-1 justify-between overflow-hidden"
                >
                  <span className={`truncate ${projectFilter ? "text-foreground font-medium" : "text-muted-foreground font-normal"}`}>
                    {projectFilter || "Filter by project..."}
                  </span>
                  <ChevronDown className="w-4 h-4 shrink-0 ml-2 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[480px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search project..." />
                  <CommandList>
                    <CommandEmpty>
                      {projectsLoading ? "Loading projects..." : "No project found."}
                    </CommandEmpty>
                    <CommandGroup>
                      {projects.map((p) => (
                        <CommandItem
                          key={p.id}
                          onSelect={() => {
                            setProjectFilter(p.name);
                            setSelectedProjectId(String(p.id));
                            setSelectedProjectName(p.name);
                            setPage(1);
                            setProjectOpen(false);
                          }}
                        >
                          {p.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {projectFilter && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setProjectFilter("");
                  setSelectedProjectId(null);
                  setSelectedProjectName("");
                  setPage(1);
                }}
                title="Clear project"
              >
                <X size={16} />
              </Button>
            )}
          </div>

          {/* CUSTOMER */}
          <div className="flex gap-2">
            <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="flex-1 justify-between overflow-hidden"
                >
                  <span className={`truncate ${customerFilter ? "text-foreground font-medium" : "text-muted-foreground font-normal"}`}>
                    {customerFilter
                      ? customers.find((c) => String(c.id) === String(customerFilter))?.name
                      : "Filter by customer..."}
                  </span>
                  <ChevronDown className="w-4 h-4 shrink-0 ml-2 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[480px] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search customer..." />
                  <CommandList>
                    <CommandEmpty>
                      {customersLoading ? "Loading customers..." : "No customer found."}
                    </CommandEmpty>
                    <CommandGroup>
                      {customers.map((c) => (
                        <CommandItem
                          key={c.id}
                          value={c.name}
                          onSelect={() => {
                            setCustomerFilter(String(c.id));
                            setPage(1);
                            setCustomerOpen(false);
                          }}
                        >
                          {c.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {customerFilter && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setCustomerFilter("");
                  setPage(1);
                }}
                title="Clear customer"
              >
                <X size={16} />
              </Button>
            )}
          </div>
        </div>

        {/* Pagination controls */}
        <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="text-sm text-muted-foreground">
            {filteredOrders.length > 0 ? (
              <>
                Showing {fromRow.toLocaleString()}–{toRow.toLocaleString()} of{" "}
                {filteredOrders.length.toLocaleString()} orders
                {hasActiveFilters && ` (filtered from ${allOrders.length.toLocaleString()})`}
              </>
            ) : (
              <>No orders match your filters</>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                setPageSize(Number(v));
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[120px]">
                <SelectValue placeholder="Page size" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="25">25 / page</SelectItem>
                <SelectItem value="50">50 / page</SelectItem>
                <SelectItem value="100">100 / page</SelectItem>
                <SelectItem value="200">200 / page</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="gap-2"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </Button>

            <div className="text-sm tabular-nums px-2">
              Page {page} of {totalPages || 1}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="gap-2"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="border border-destructive/50 rounded-lg p-4 bg-destructive/10">
          <div className="flex items-start gap-3">
            <X className="w-5 h-5 text-destructive mt-0.5" />
            <p className="text-sm font-medium text-destructive">{error}</p>
          </div>
        </div>
      )}

      {/* LIST VIEW */}
      {viewMode === "list" && (
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-white z-10">
                <TableRow>
                  <TableHead className="w-[80px]">Order ID</TableHead>
                  <TableHead className="w-[120px]">Date</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead className="w-[140px]">Type</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead className="w-[120px]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <div className="flex flex-col items-center gap-3">
                        <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                        <span className="text-sm text-muted-foreground">Loading orders...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading && paginatedOrders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12">
                      <div className="flex flex-col items-center gap-3">
                        <Package className="w-10 h-10 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">No orders found</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {hasActiveFilters
                              ? "Try adjusting your filters"
                              : "No orders available"}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading &&
                  paginatedOrders.map((o) => (
                    <TableRow
                      key={o.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() =>
                        navigate(`/orders/${o.id}`, {
                          state: { backTo: `${location.pathname}${location.search}` },
                        })
                      }
                    >
                      <TableCell className="font-medium tabular-nums">#{o.id}</TableCell>
                      <TableCell className="tabular-nums text-muted-foreground">
                        {dateOnlyStr(o.order_date)}
                      </TableCell>
                      <TableCell className="font-medium">{o.username}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${getOrderTypeColor(
                            o.order_type
                          )}`}
                        >
                          {o.order_type}
                        </span>
                      </TableCell>
                      <TableCell>
                        {o.order_type === "PROJECT" && (
                          <span className="font-medium">{o.project_name}</span>
                        )}
                        {o.order_type === "DISTRIBUTION" && (
                          <span className="font-medium">{o.customer_name || "—"}</span>
                        )}
                        {o.order_type === "AFTER_SALES" && (
                          <div className="flex flex-col">
                            <span className="font-medium">{o.project_name || "—"}</span>
                            {o.customer_name && (
                              <span className="text-xs text-muted-foreground">
                                {o.customer_name}
                              </span>
                            )}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(o.status)}>{o.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* EXPANDED VIEW */}
      {viewMode === "expanded" && (
        <div className="space-y-4">
          {loading && (
            <div className="border rounded-lg p-12">
              <div className="flex flex-col items-center gap-3">
                <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                <span className="text-sm text-muted-foreground">Loading orders...</span>
              </div>
            </div>
          )}

          {!loading && paginatedOrders.length === 0 && (
            <div className="border rounded-lg p-12">
              <div className="flex flex-col items-center gap-3">
                <Package className="w-10 h-10 text-muted-foreground" />
                <div className="text-center">
                  <p className="text-sm font-medium">No orders found</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {hasActiveFilters
                      ? "Try adjusting your filters"
                      : "No orders available"}
                  </p>
                </div>
              </div>
            </div>
          )}

          {!loading && paginatedOrders.length > 0 && (
            <div className="max-h-[600px] overflow-y-auto space-y-4 pr-2">
              {paginatedOrders.map((order) => (
                <div
                  key={order.id}
                  className="border rounded-lg p-5 hover:shadow-md transition-shadow bg-white"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-lg">Order #{order.id}</span>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${getOrderTypeColor(
                            order.order_type
                          )}`}
                        >
                          {order.order_type}
                        </span>
                        <Badge variant={getStatusVariant(order.status)}>{order.status}</Badge>
                      </div>

                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          {dateOnlyStr(order.order_date)}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5" />
                          {order.username}
                        </span>

                        {order.project_name && (
                          <span className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5" />
                            {order.project_name}
                          </span>
                        )}
                        {/* ✅ customer_name now populated for all order types */}
                        {order.customer_name && (
                          <span className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5" />
                            {order.customer_name}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <InlineOrderItems
                    orderId={order.id}
                    cache={orderItemsCache}
                    setCache={setOrderItemsCache}
                    onNavigate={() =>
                      navigate(`/orders/${order.id}`, {
                        state: { backTo: `${location.pathname}${location.search}` },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REPORT VIEW */}
      {viewMode === "report" && (
        <div className="space-y-4">
          {!selectedProjectId ? (
            <div className="border rounded-lg p-8 text-sm text-muted-foreground">
              Select a project from the Project filter to view its materials report.
            </div>
          ) : (
            <ProjectOrderReport
              projectId={selectedProjectId}
              projectName={selectedProjectName}
              onCreateNewOrder={() => {
                navigate("/inventory", {
                  state: {
                    from: "orders_report",
                    projectId: selectedProjectId,
                    projectName: selectedProjectName,
                    initialTab: "products",
                  },
                });
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}