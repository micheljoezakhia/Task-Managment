import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/shadcn_components/button";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { ArrowUpRight, Loader2, CheckCircle2, Package } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

/* ----------------------------------------
   GapBadge — mirrors the bg-{color}-100 text-{color}-800 badge
   pattern used across OrderDetailsPage & ProcurementDetailsPage
---------------------------------------- */
function GapBadge({ gap }) {
  if (gap > 0.00001) {
    return (
      <Badge className="bg-amber-100 text-amber-800 text-xs font-medium">
        Under-issued by {gap}
      </Badge>
    );
  }
  if (gap < -0.00001) {
    return (
      <Badge className="bg-rose-100 text-rose-800 text-xs font-medium">
        Over-issued by {Math.abs(gap)}
      </Badge>
    );
  }
  return (
    <Badge className="bg-emerald-100 text-emerald-800 text-xs font-medium">
      Balanced
    </Badge>
  );
}

/* ----------------------------------------
   ReconciliationPage
---------------------------------------- */
export default function ReconciliationPage() {
  const navigate = useNavigate();
  const { userId } = useAuth();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editedQty, setEditedQty] = useState({});
  const [savingOrders, setSavingOrders] = useState(new Set());

  /* ----------------------------------------
     Fetch
  ---------------------------------------- */
  const fetchData = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(
        `${BASE_URL}/get_pending_reconciliations.php?user_id=${userId}`,
        { credentials: "include" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || "Failed to load reconciliations");
      }
      setOrders(data.orders || []);
      setEditedQty({});
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  /* ----------------------------------------
     Helpers
  ---------------------------------------- */
  const getQtyForItem = (item) => {
    if (editedQty[item.item_id] !== undefined) {
      return editedQty[item.item_id];
    }
    return item.effective_issued;
  };

  const orderHasChanges = (order) => {
    return order.items.some((item) => {
      const current = getQtyForItem(item);
      return Math.abs(current - item.requested) > 0.00001;
    });
  };

  /* ----------------------------------------
     Save
  ---------------------------------------- */
  const saveOrder = async (order) => {
    setSavingOrders((prev) => new Set(prev).add(order.order_id));
    try {
      const toSave = order.items.filter((item) => {
        const newQty = getQtyForItem(item);
        return Math.abs(newQty - item.requested) > 0.00001;
      });
      if (toSave.length === 0) return;

      for (const item of toSave) {
        const res = await fetch(`${BASE_URL}/update_order_item_quantity.php`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            inv_order_item_id: item.item_id,
            new_quantity: getQtyForItem(item),
            actor: "reconcile",
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data?.success === false) {
          throw new Error(data?.error || `Failed to update item ${item.item_id}`);
        }
      }

      toast.success(`Order #${order.order_id} reconciled`, {
        description: `${toSave.length} item${toSave.length !== 1 ? "s" : ""} updated`,
      });
      await fetchData();
    } catch (e) {
      toast.error(e.message || "Reconciliation failed");
    } finally {
      setSavingOrders((prev) => {
        const next = new Set(prev);
        next.delete(order.order_id);
        return next;
      });
    }
  };

  /* ----------------------------------------
     LOADING STATE
     — mirrors ProcurementDetailsPage's centered spinner pattern
  ---------------------------------------- */
  if (loading && orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-primary mb-3" />
        <span className="text-sm">Loading reconciliations…</span>
      </div>
    );
  }

  /* ----------------------------------------
     ERROR STATE
     — matches the destructive error banner in ProcurementDetailsPage
  ---------------------------------------- */
  if (error) {
    return (
      <div className="max-w-4xl mx-auto mt-6 px-2">
        <div className="border border-destructive/50 rounded-lg p-3 bg-destructive/10">
          <p className="text-sm font-medium text-destructive">{error}</p>
        </div>
      </div>
    );
  }

  /* ----------------------------------------
     EMPTY STATE
     — mirrors ProcurementDetailsPage's empty table pattern
        (icon + title + subtitle, centered)
  ---------------------------------------- */
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <div className="flex items-center justify-center w-16 h-16 rounded-full bg-emerald-100 mb-4">
          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
        </div>
        <div className="text-base font-semibold text-foreground">All caught up</div>
        <div className="text-sm mt-1">No orders need reconciliation right now.</div>
      </div>
    );
  }

  /* ----------------------------------------
     MAIN RENDER
  ---------------------------------------- */
  const totalItems = orders.reduce((s, o) => s + o.items.length, 0);

  return (
    <div className="max-w-4xl mx-auto mt-6 space-y-4 px-2">

      {/* ── Page Header ──────────────────────────────────────
          Layout mirrors OrderDetailsPage's header block:
            flex items-center justify-between inside p-4 border-b
          Typography:
            title → text-lg font-semibold  (same as Reconciliation original)
            subtitle → text-xs text-muted-foreground (matches the "User:" / "Target:" label scale)
      ──────────────────────────────────────────────────── */}
      <div className="bg-background border rounded-lg shadow-sm overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            {/* Icon pill — same bg-muted/50 pattern as ProcurementDetails info cards */}
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-muted/50">
              <Package className="w-4 h-4 text-muted-foreground" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Reconciliation</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {totalItems} item{totalItems !== 1 ? "s" : ""} across{" "}
                {orders.length} order{orders.length !== 1 ? "s" : ""} need attention
              </p>
            </div>
          </div>
        </div>
        <div className="divide-y">
          {orders.map((order) => {
            const isSaving = savingOrders.has(order.order_id);
            const hasDirty = orderHasChanges(order);

            return (
              <div key={order.order_id}>
                <div className="flex items-center justify-between px-4 py-3 bg-slate-50/80 border-b border-slate-200">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm font-semibold text-foreground">
                      Order #{order.order_id}
                    </span>
                    <Badge variant="outline" className="text-xs font-medium">
                      {order.order_type}
                    </Badge>
                    {order.target_name && (
                      <span className="text-xs text-muted-foreground">
                        → {order.target_name}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      className="text-xs text-blue-600 hover:underline flex items-center gap-0.5 font-medium"
                      onClick={() =>
                        navigate(`/orders/${order.order_id}`, {
                          state: { backTo: "/inventory?tab=reconcile" },
                        })
                      }
                    >
                      View order <ArrowUpRight className="h-3 w-3" />
                    </button>
                    <Button
                      size="sm"
                      disabled={!hasDirty || isSaving}
                      onClick={() => saveOrder(order)}
                    >
                      {isSaving && (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      )}
                      {isSaving ? "Saving…" : "Reconcile"}
                    </Button>
                  </div>
                </div>

                {/* Items table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50">
                        <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Product
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                           Issued
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          Requested
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          New Requested
                        </th>
                        <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                          
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => {
                        const currentQty = getQtyForItem(item);
                        const willChange = Math.abs(currentQty - item.requested) > 0.00001;

                        return (
                          <tr
                            key={item.item_id}
                            className={`border-b last:border-0 transition-colors ${
                              willChange ? "bg-blue-50/30" : "hover:bg-slate-50/80"
                            }`}
                          >
                            {/* Product cell — name + meta subtitle, same pattern as
                                ProcurementDetailsPage product column */}
                            <td className="px-4 py-3">
                              <div className="font-medium text-foreground">
                                {item.product_name}
                              </div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                {item.brand} • {item.category}
                              </div>
                            </td>

                            {/* Effective issued — right-aligned, font-medium, tabular-nums
                                matches the "Given / Returned / Remaining" columns in OrderDetailsPage */}
                            <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">
                              {item.effective_issued}
                            </td>

                            {/* Current requested — muted, same visual weight as
                                "Received" column in ProcurementDetailsPage */}
                            <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                              {item.requested}
                            </td>

                            {/* Editable input — dirty state uses border-blue-300 bg-blue-50
                                (kept from original, consistent with inline-edit convention).
                                Clean state uses border-slate-200 (matches the system border tone). */}
                            <td className="px-4 py-3 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min={item.min_allowed}
                                value={currentQty}
                                onChange={(e) => {
                                  const raw = e.target.value;
                                  const n = Number(raw);
                                  setEditedQty((prev) => ({
                                    ...prev,
                                    [item.item_id]: raw === "" ? 0 : n,
                                  }));
                                }}
                                onBlur={(e) => {
                                  let n = Number(e.target.value);
                                  if (!Number.isFinite(n) || n < item.min_allowed) {
                                    n = item.min_allowed;
                                  }
                                  setEditedQty((prev) => ({
                                    ...prev,
                                    [item.item_id]: n,
                                  }));
                                }}
                                disabled={isSaving}
                                className={`w-24 text-right border rounded px-2 py-1.5 text-sm
                                  focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1
                                  disabled:opacity-50 disabled:cursor-not-allowed
                                  transition-colors
                                  ${willChange
                                    ? "border-blue-300 bg-blue-50"
                                    : "border-slate-200 bg-white hover:border-slate-300"
                                  }`}
                              />
                            </td>

                            {/* Gap badge — right-aligned, uses the shared badge color system */}
                            <td className="px-4 py-3 text-right">
                              <GapBadge gap={item.gap} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}