import React, { useEffect, useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Loader2 } from "lucide-react";


const BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

export default function IssueQtyDialog({
  open,
  onClose,
  onSubmit,
  item,
}) {
  /* ========================================
     EXISTING STATE (UNCHANGED)
  ======================================== */
  const [qty, setQty] = useState("1");
  const [loading, setLoading] = useState(false);

  /* ========================================
     CABLE STATE
  ======================================== */
  const [pieces, setPieces] = useState([]);
  const [selected, setSelected] = useState({});
  const [loadingPieces, setLoadingPieces] = useState(false);

  const isCable = item?.is_cable === true || item?.brand === "CableCuts";

const remainingToIssue = useMemo(() => {
  if (!item) return 0;

  const requested = Number(item.quantity || 0);

  if (isCable) {
    const issuedFromAllocations = (item.cable_allocations || []).reduce(
      (s, a) => s + Number(a.issued_m || 0),
      0
    );

    return Math.max(
      0,
      Number((requested - issuedFromAllocations).toFixed(6))
    );
  }

  return Math.max(
    0,
    Number((requested - Number(item.issued_qty || 0)).toFixed(6))
  );
}, [item, isCable]);

  const [quickAddMeters, setQuickAddMeters] = useState("");

  /* ========================================
     LOAD AVAILABLE CABLE PIECES
  ======================================== */
  useEffect(() => {
    if (!open || !isCable || !item?.product_id) return;

    setLoadingPieces(true);
    fetch(
      `${BASE_URL}/get_cable_pieces.php?product_id=${item.product_id}`,
      { credentials: "include" }
    )
      .then((r) => r.json())
      .then((d) => {
        setPieces(d?.pieces || []);
        setSelected({});
      })
      .finally(() => setLoadingPieces(false));
  }, [open, isCable, item]);

  /* ========================================
     TOTAL METERS TO ISSUE
  ======================================== */
  const totalIssued = useMemo(() => {
    return Object.values(selected).reduce(
      (s, v) => s + (Number(v) || 0),
      0
    );
  }, [selected]);

const canSubmit = !loading && (
  !isCable
    ? Number(qty) > 0
    : totalIssued > 0
);

  /* ========================================
     SUBMIT
  ======================================== */
  const handleConfirm = async () => {
    if (loading) return;

    try {
      setLoading(true);
    if (!isCable) {
      await onSubmit(Number(qty), false);  // ← false = API not done yet
      return;
    }
      if (isCable && totalIssued <= 0) {
  throw new Error("Select or add at least one cable piece");
}


const cable_issues = Object.entries(selected).map(
  ([key, issued_m]) => {
    if (String(key).startsWith("new-")) {
      return {
        piece_id: 0,
        issued_m: Number(issued_m),
        create_piece: true,
      };
    }

    return {
      piece_id: Number(key),
      issued_m: Number(issued_m),
    };
  }
);


      const res = await fetch(`${BASE_URL}/issue_item.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          inv_order_item_id: item.id,
          issue_qty: totalIssued,
          cable_issues,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || "Issue failed");
      }

      await onSubmit?.(totalIssued, true);
    } catch (e) {
      alert(e.message || "Failed to issue item");
    } finally {
      setLoading(false);
    }
  };
useEffect(() => {
  if (!open) {
    setSelected({});
    setPieces([]);
    setQuickAddMeters("");
    setQty("1");
    setLoading(false);
  }
}, [open]);

  /* ========================================
     RENDER
  ======================================== */
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Issue quantity</DialogTitle>
        </DialogHeader>

        {!isCable && (
          <Input
            type="number"
            min={0}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            disabled={loading}
          />
        )}

        {isCable && (
          <div className="space-y-3">
            <div className="text-sm">
              Remaining to issue:{" "}
              <strong>{remainingToIssue}m</strong>
            </div>

            {loadingPieces && (
              <div className="flex items-center gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading cable pieces…
              </div>
            )}

            {/* ✅ SCROLLABLE CONTAINER */}
            <div className="max-h-[300px] overflow-y-auto space-y-2 pr-2">
              {!loadingPieces &&
                pieces.map((p) => {
                  const currentValue = selected[p.id] ?? 0;
                  const isSelected = currentValue > 0;

                  return (
                    <div
                      key={p.id}
                      className={`border rounded p-3 space-y-2 transition-colors ${
                        isSelected ? "border-blue-400 bg-blue-50/40" : ""
                      }`}
                    >
                      {/* Label row */}
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">
                          Piece – {p.length_m.toFixed(2)}m total
                        </span>
                        {/* ✅ "Full" shortcut button */}
                        <button
                          type="button"
                          className={`text-xs px-2 py-0.5 rounded border transition-colors ${
                            currentValue === p.length_m
                              ? "bg-blue-100 border-blue-300 text-blue-700"
                              : "bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200"
                          }`}
                          onClick={() =>
                            setSelected((prev) => ({
                              ...prev,
                              [p.id]: currentValue === p.length_m ? 0 : p.length_m,
                            }))
                          }
                          disabled={loading}
                        >
                          Full
                        </button>
                      </div>

                      {/* ✅ Partial quantity input row */}
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          min={0}
                          max={p.length_m}
                          step="0.01"
                          placeholder="0"
                          value={currentValue > 0 ? currentValue : ""}
                          onChange={(e) => {
                            const raw = e.target.value;
                            // Allow clearing the field
                            if (raw === "" || raw === "0") {
                              setSelected((prev) => {
                                const next = { ...prev };
                                delete next[p.id];
                                return next;
                              });
                              return;
                            }
                            const n = Number(raw);
                            if (Number.isFinite(n) && n > 0) {
                              // Clamp to piece length
                              setSelected((prev) => ({
                                ...prev,
                                [p.id]: Math.min(n, p.length_m),
                              }));
                            }
                          }}
                          onBlur={(e) => {
                            const n = Number(e.target.value);
                            if (!Number.isFinite(n) || n <= 0) {
                              setSelected((prev) => {
                                const next = { ...prev };
                                delete next[p.id];
                                return next;
                              });
                            }
                          }}
                          className="flex-1"
                          disabled={loading}
                        />
                        <span className="text-sm text-muted-foreground">/ {p.length_m.toFixed(2)}m</span>
                      </div>

                      {/* ✅ Remainder preview — only when partial */}
                      {isSelected && currentValue < p.length_m && (
                        <div className="text-xs text-amber-600 bg-amber-50 rounded px-2 py-1">
                          Remainder: {(p.length_m - currentValue).toFixed(2)}m will stay as a new piece
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* ===============================
              QUICK ADD PIECE (ON ISSUE) — UNCHANGED
            ================================ */}
            <div className="border rounded p-3 space-y-2 bg-muted/30">
              <div className="text-sm font-medium">
                Add piece now
              </div>

              <div className="flex gap-2">
                <Input
                  type="number"
                  min={0}
                  placeholder="Meters"
                  value={quickAddMeters}
                  onChange={(e) => setQuickAddMeters(e.target.value)}
                  disabled={loading}
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loading || Number(quickAddMeters) <= 0}
                  onClick={() => {
                    const m = Number(quickAddMeters);
                    if (m > 0) {
                      setSelected((prev) => ({
                        ...prev,
                        [`new-${Date.now()}`]: m,
                      }));
                      setQuickAddMeters("");
                    }
                  }}
                >
                  Add
                </Button>
              </div>
            </div>

            <div className="border-t pt-3 flex justify-between font-medium">
              <span>Total to issue</span>
              <span>{totalIssued.toFixed(2)}m</span>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!canSubmit}>
            {loading && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Confirm
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}