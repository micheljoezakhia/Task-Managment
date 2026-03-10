import React, { useEffect, useMemo, useState } from "react";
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

export default function ReturnQtyDialog({
  open,
  item,
  max,
  onClose,
  onSubmit,
}) {
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(false);

  // 🔌 Cable piece return state
  // key = cable_piece_id, value = meters to return
  const [pieceReturns, setPieceReturns] = useState({});

  useEffect(() => {
    if (!open || !item) return;

    setQty(Math.min(1, max || 1));

    // Initialize piece returns for cable items
    if (item.is_cable && Array.isArray(item.cable_allocations)) {
      const initial = {};

      item.cable_allocations.forEach((a) => {
        const available =
          Number(a.issued_m || 0) - Number(a.returned_m || 0);

        if (available > 0) {
          // 🔑 IMPORTANT: use cable_piece_id (not piece_id)
          initial[a.cable_piece_id] = 0;
        }
      });

      setPieceReturns(initial);
    } else {
      setPieceReturns({});
    }
  }, [open, item, max]);

  const parsedQty = useMemo(() => {
    const n = Number(qty);
    if (Number.isNaN(n)) return 1;
    return Math.max(1, Math.min(max || 1, n));
  }, [qty, max]);

  // 🔢 Total meters selected across all cable pieces
  const totalCableReturned = useMemo(() => {
    return Object.values(pieceReturns).reduce(
      (sum, v) => sum + Number(v || 0),
      0
    );
  }, [pieceReturns]);

  const handleSubmit = async () => {
    if (loading || !item) return;

    try {
      setLoading(true);

      // 🔌 Cable item → piece-level return
      if (item.is_cable) {
        if (totalCableReturned <= 0) {
          throw new Error("Return quantity must be greater than zero");
        }

        if (totalCableReturned > max) {
          throw new Error("Returned meters exceed allowed quantity");
        }

        const cable_returns = Object.entries(pieceReturns)
          .filter(([, m]) => Number(m) > 0)
          .map(([cable_piece_id, returned_m]) => ({
            // PHP expects: piece_id
            piece_id: Number(cable_piece_id),
            returned_m: Number(returned_m),
          }));

        await onSubmit(totalCableReturned, false, cable_returns);
      } else {
        // 📦 Normal (non-cable) item
        if (parsedQty <= 0) return;
        await onSubmit(parsedQty);
      }

      onClose();
    } finally {
      setLoading(false);
    }
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !loading && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Return Item</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Item info */}
          <div className="text-sm">
            <div className="font-medium">{item.product_name}</div>
            <div className="text-muted-foreground">
              Max returnable: {max}
            </div>
          </div>

          {/* 🔌 Cable piece UI */}
          {item.is_cable && Array.isArray(item.cable_allocations) ? (
            <div className="space-y-3">
              <div className="text-xs font-medium text-muted-foreground">
                Cable pieces
              </div>

              {/* Scrollable list of cable pieces */}
              <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                {item.cable_allocations.map((a) => {
                  const available =
                    Number(a.issued_m || 0) - Number(a.returned_m || 0);

                  if (available <= 0) return null;

                  return (
                    <div
                      key={a.cable_piece_id}
                      className="flex items-center gap-3"
                    >
                      <div className="flex-1 text-sm">
                        Piece #{a.cable_piece_id}
                        <div className="text-xs text-muted-foreground">
                          Available: {available} m
                        </div>
                      </div>

                      <Input
                        type="number"
                        min={0}
                        max={available}
                        value={pieceReturns[a.cable_piece_id] ?? 0}
                        onChange={(e) =>
                          setPieceReturns((prev) => ({
                            ...prev,
                            [a.cable_piece_id]: Math.max(
                              0,
                              Math.min(
                                available,
                                Number(e.target.value) || 0
                              )
                            ),
                          }))
                        }
                        className="w-24"
                        disabled={loading}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="text-sm font-medium">
                Total to return: {totalCableReturned} m
              </div>
            </div>
          ) : (
            /* 📦 Normal item qty */
            <div>
              <label className="text-xs text-muted-foreground block mb-1">
                Quantity to return
              </label>
              <Input
                type="number"
                min={1}
                max={max}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                disabled={loading}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              loading ||
              (item.is_cable
                ? totalCableReturned <= 0
                : parsedQty <= 0)
            }
          >
            {loading && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Return
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}