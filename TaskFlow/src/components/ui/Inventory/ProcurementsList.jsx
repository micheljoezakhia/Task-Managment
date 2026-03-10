import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "../shadcn_components/table";
import { Badge } from "../shadcn_components/badge";
import { Button } from "../shadcn_components/button";
import {
  Eye,
  RefreshCcw,
  AlertTriangle,
  Package,
  ExternalLink,
  Scissors,
  Briefcase,
} from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

async function jget(url) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false)
    throw new Error(data?.error || `Request failed: ${res.status}`);
  return data;
}

function StatusBadge({ status }) {
  const s = String(status || "").toLowerCase();
  const variant =
    s === "delivered" ? "secondary" : s === "pending" ? "outline" : "secondary";
  const className =
    s === "delivered"
      ? "bg-green-100 text-green-800"
      : s === "pending"
      ? "bg-amber-100 text-amber-800 border-amber-200"
      : "";

  return (
    <Badge variant={variant} className={className}>
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </Badge>
  );
}

/* ======================================================
   INLINE PROCUREMENT ITEMS (lazy, cached)
====================================================== */
function InlineProcurementItems({ procurementId, cache, setCache, onNavigate }) {
  const entry = cache.get(procurementId) || {
    status: "idle",
    items: [],
    error: "",
  };

  const load = async () => {
    if (entry.status === "loading") return;

    const controller = new AbortController();
    setCache((prev) => {
      const next = new Map(prev);
      next.set(procurementId, { ...entry, status: "loading", error: "", controller });
      return next;
    });

    try {
      const data = await jget(
        `${BASE_URL}/get_procurement.php?id=${encodeURIComponent(procurementId)}`
      );
      setCache((prev) => {
        const next = new Map(prev);
        next.set(procurementId, {
          status: "ready",
          items: Array.isArray(data.items) ? data.items : [],
          error: "",
        });
        return next;
      });
    } catch (e) {
      if (e?.name === "AbortError") return;
      setCache((prev) => {
        const next = new Map(prev);
        next.set(procurementId, {
          status: "error",
          items: [],
          error: e.message || "Failed",
        });
        return next;
      });
    }
  };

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
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-3 mt-3 border-t">
        <RefreshCcw className="w-3 h-3 animate-spin" />
        Loading items...
      </div>
    );
  }

  if (entry.status === "error") {
    return (
      <div className="mt-3 border-t pt-3 flex items-center justify-between">
        <span className="text-sm text-destructive">
          {entry.error || "Failed to load items"}
        </span>
        <Button size="sm" variant="outline" onClick={load}>
          Retry
        </Button>
      </div>
    );
  }

  const items = entry.items;

  if (items.length === 0) {
    return (
      <div className="text-sm text-muted-foreground py-3 text-center bg-slate-50 rounded mt-3">
        No items in this procurement
      </div>
    );
  }

  return (
    <div className="mt-3 border-t pt-3">
      <div className="border rounded-lg overflow-hidden bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              <TableHead className="w-10 text-center">#</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="w-24">Acc Code</TableHead>
              <TableHead>Project</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead className="w-24 text-right">Ordered</TableHead>
              <TableHead className="w-24 text-right">Received</TableHead>
              <TableHead className="w-24 text-right">Remaining</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item, idx) => {
              const isCable = item.brand?.toLowerCase() === "cablecuts";
              const remaining = Number(item.remaining_qty ?? 0);

              return (
                <TableRow key={item.id ?? idx} className="hover:bg-slate-50/50">
                  <TableCell className="text-center font-semibold text-slate-600">
                    {idx + 1}
                  </TableCell>

                  <TableCell>
                    <div className="flex items-center gap-2 font-medium">
                      {isCable && <Scissors className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                      {item.product_name || item.name}
                    </div>
                  </TableCell>

                  <TableCell className="text-sm font-mono text-muted-foreground">
                    {item.Acc_Code || "—"}
                  </TableCell>

                  <TableCell className="text-sm">
                    {item.project_name ? (
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3 h-3 text-muted-foreground shrink-0" />
                        <span className="font-medium">{item.project_name}</span>
                      </div>
                    ) : (
                      <span className="italic text-muted-foreground">—</span>
                    )}
                  </TableCell>

                  <TableCell className="text-sm text-muted-foreground">
                    {item.notes || <span className="italic">—</span>}
                  </TableCell>

                  <TableCell className="text-right tabular-nums font-medium">
                    {item.ordered_qty}
                  </TableCell>

                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {item.received_qty}
                  </TableCell>

                  <TableCell className="text-right tabular-nums font-semibold">
                    <span className={remaining > 0 ? "text-amber-600" : "text-emerald-600"}>
                      {remaining}
                    </span>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground px-1">
        <span>
          {items.length} item{items.length !== 1 ? "s" : ""} total
        </span>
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
export default function ProcurementsList({ filters, viewMode = "list" }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [procurements, setProcurements] = useState([]);
  const [error, setError] = useState("");

  // Shared cache for inline items across all expanded cards
  const [itemsCache, setItemsCache] = useState(() => new Map());

  const fetchProcurements = async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (filters) {
        Object.entries(filters).forEach(([key, value]) => {
          if (value !== null && value !== undefined && value !== "") {
            params.append(key, value);
          }
        });
      }

      const url = `${BASE_URL}/get_procurements.php${
        params.toString() ? `?${params.toString()}` : ""
      }`;

      const data = await jget(url);
      setProcurements(Array.isArray(data.procurements) ? data.procurements : []);
    } catch (e) {
      setError(e.message);
      setProcurements([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProcurements();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(filters)]);

  const handleNavigate = (id) =>
    navigate(`/procurement/${id}`, {
      state: { backTo: window.location.pathname + window.location.search },
    });

  /* ── SHARED EMPTY / LOADING STATES ── */
  const isEmpty = !loading && procurements.length === 0;

  return (
    <div className="space-y-4">
      {/* ERROR */}
      {error && (
        <div className="border border-destructive/50 rounded-lg p-4 bg-destructive/10">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive mt-0.5" />
            <p className="text-sm font-medium text-destructive">{error}</p>
          </div>
        </div>
      )}

      {/* ══════════════════════════════
          LIST VIEW
      ══════════════════════════════ */}
      {viewMode === "list" && (
        <div className="border rounded-lg overflow-hidden">
          <div className="overflow-x-auto max-h-[60vh] md:max-h-[70vh]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">#</TableHead>
                  <TableHead className="min-w-[140px]">User</TableHead>
                  <TableHead className="min-w-[180px]">Supplier</TableHead>
                  <TableHead className="min-w-[180px]">Project</TableHead>
                  <TableHead className="min-w-[120px]">Created</TableHead>
                  <TableHead className="min-w-[140px]">Expected Delivery</TableHead>
                  <TableHead className="w-[140px]">Status</TableHead>
                  <TableHead className="text-right w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12">
                      <div className="flex flex-col items-center gap-3">
                        <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                        <span className="text-sm text-muted-foreground">
                          Loading procurements...
                        </span>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {isEmpty && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12">
                      <div className="flex flex-col items-center gap-3">
                        <Package className="w-10 h-10 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">No procurements found</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            Create your first procurement to get started
                          </p>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {!loading &&
                  procurements.map((p) => (
                    <TableRow key={p.id} className="hover:bg-muted/50">
                      <TableCell className="font-medium">{p.id}</TableCell>
                      <TableCell>{p.username || p.user_id}</TableCell>
                      <TableCell>
                        {p.supplier_name || (
                          <span className="text-muted-foreground italic">—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {p.project_name ? (
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{p.project_name}</span>
                            {p.has_item_projects === 1 && (
                              <Badge
                                variant="outline"
                                className="text-[10px] px-1.5 py-0.5 leading-none"
                              >
                                Items
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground italic">—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {p.created_at?.slice(0, 10)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{p.expected_date}</TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleNavigate(p.id)}
                          className="gap-2"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {/* ══════════════════════════════
          EXPANDED VIEW
      ══════════════════════════════ */}
      {viewMode === "expanded" && (
        <div className="space-y-4">
          {loading && (
            <div className="border rounded-lg p-12">
              <div className="flex flex-col items-center gap-3">
                <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                <span className="text-sm text-muted-foreground">
                  Loading procurements...
                </span>
              </div>
            </div>
          )}

          {isEmpty && (
            <div className="border rounded-lg p-12">
              <div className="flex flex-col items-center gap-3">
                <Package className="w-10 h-10 text-muted-foreground" />
                <div className="text-center">
                  <p className="text-sm font-medium">No procurements found</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Create your first procurement to get started
                  </p>
                </div>
              </div>
            </div>
          )}

          {!loading && procurements.length > 0 && (
            <div className="max-h-[600px] overflow-y-auto space-y-4 pr-2">
              {procurements.map((p) => (
                <div
                  key={p.id}
                  className="border rounded-lg p-5 hover:shadow-md transition-shadow bg-white"
                >
                  {/* Card header */}
                  <div className="flex items-start justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span className="font-semibold text-lg">
                          Procurement #{p.id}
                        </span>
                        <StatusBadge status={p.status} />
                        {p.has_item_projects === 1 && (
                          <Badge
                            variant="outline"
                            className="text-[10px] px-1.5 py-0.5 leading-none"
                          >
                            Items
                          </Badge>
                        )}
                      </div>

                      <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                        {p.username && (
                          <span className="flex items-center gap-1.5">
                            <span className="font-medium text-foreground">
                              {p.username}
                            </span>
                          </span>
                        )}
                        {p.supplier_name && (
                          <span className="flex items-center gap-1.5">
                            <Package className="w-3.5 h-3.5" />
                            {p.supplier_name}
                          </span>
                        )}
                        {p.project_name && (
                          <span className="flex items-center gap-1.5">
                            <Briefcase className="w-3.5 h-3.5" />
                            {p.project_name}
                          </span>
                        )}
                        {p.created_at && (
                          <span className="tabular-nums">
                            {p.created_at.slice(0, 10)}
                          </span>
                        )}
                        {p.expected_date && (
                          <span className="tabular-nums text-xs">
                            Expected: {p.expected_date}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Quick View button */}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleNavigate(p.id)}
                      className="gap-2 shrink-0"
                    >
                      <Eye className="w-4 h-4" />
                      View
                    </Button>
                  </div>

                  {/* Lazy items */}
                  <InlineProcurementItems
                    procurementId={p.id}
                    cache={itemsCache}
                    setCache={setItemsCache}
                    onNavigate={() => handleNavigate(p.id)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}