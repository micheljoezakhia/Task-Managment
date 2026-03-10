import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Label } from "@/components/ui/shadcn_components/label";

export default function ReturnRequestDialog({
  open,
  orderItemId,
  productName,
  max,
  isCable = false,
  cableAllocations = null,
  orderInfo = null,
  onClose,
  onSubmit,
}) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  
  // Cable-specific state
  const [pieceInputs, setPieceInputs] = useState({});

  useEffect(() => {
    if (open) {
      setQty(max > 0 ? 1 : 0);
      setNote("");
      setSubmitting(false);
      
      // Initialize cable inputs
      if (isCable && cableAllocations) {
        const inputs = {};
        cableAllocations.forEach((alloc) => {
          inputs[alloc.allocation_id] = "";
        });
        setPieceInputs(inputs);
      } else {
        setPieceInputs({});
      }
    }
  }, [open, max, isCable, cableAllocations]);

  // Calculate total for cables
  const totalReturnQty = isCable
    ? Object.values(pieceInputs).reduce(
        (sum, val) => sum + (parseFloat(val) || 0),
        0
      )
    : qty;

  const canSubmit = !submitting && (
    isCable 
      ? totalReturnQty > 0
      : qty > 0 && qty <= max
  );

  const handleSubmit = async () => {
    if (!canSubmit) return;

    try {
      setSubmitting(true);
      
      if (isCable) {
        // Build cable_returns array
        const cable_returns = cableAllocations
          .map((alloc) => {
            const returned_m = parseFloat(pieceInputs[alloc.allocation_id] || 0);
            
            if (returned_m <= 0) return null;
            
            if (returned_m > alloc.max_returnable_m) {
              throw new Error(
                `Cannot return ${returned_m}m for piece (max: ${alloc.max_returnable_m.toFixed(2)}m)`
              );
            }
            
            return {
              allocation_id: alloc.allocation_id,
              piece_id: alloc.cable_piece_id,
              returned_m,
            };
          })
          .filter(Boolean);

        if (cable_returns.length === 0) {
          throw new Error("At least one piece must have return quantity");
        }

        await onSubmit({
          qty: totalReturnQty,
          note: note.trim() || null,
          cable_returns,
        });
      } else {
        // Non-cable return
        await onSubmit({
          qty,
          note: note.trim() || null,
        });
      }
    } catch (error) {
      alert(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Request Return</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto flex-1 px-1">
          {/* Order Info */}
          {orderInfo && (
            <div className="text-sm bg-muted/30 p-3 rounded-lg">
              <div className="font-medium">Order #{orderInfo.order_id}</div>
              <div className="text-muted-foreground">{orderInfo.order_date}</div>
            </div>
          )}

          {/* Product */}
          <div className="text-sm">
            <span className="text-muted-foreground">Product</span>
            <div className="font-medium flex items-center gap-2">
              {productName}
              {isCable && (
                <Badge variant="secondary" className="text-xs">
                  Cable
                </Badge>
              )}
            </div>
          </div>

          {/* NON-CABLE: Simple Quantity Input */}
          {!isCable && (
            <div className="space-y-1">
              <label className="text-sm font-medium">
                Quantity to return
              </label>

              <Input
                type="number"
                min={1}
                max={max}
                value={qty}
                onChange={(e) =>
                  setQty(
                    Math.min(
                      max,
                      Math.max(0, Number(e.target.value))
                    )
                  )
                }
              />

              <div className="text-xs text-muted-foreground">
                Max returnable: {max}
              </div>
            </div>
          )}

          {/* CABLE: Per-Piece Inputs */}
          {isCable && cableAllocations && (
            <div className="space-y-3">
              <Label>Return meters per piece</Label>
              
              <div className="space-y-2 max-h-[300px] overflow-y-auto border rounded-md p-3">
                {cableAllocations.map((alloc) => {
                  const maxReturn = alloc.max_returnable_m;
                  const allocId = alloc.allocation_id;
                  const isFullyReturned = maxReturn <= 0;

                  return (
                    <div
                      key={allocId}
                      className={`border rounded-md p-3 space-y-2 ${
                        isFullyReturned ? 'opacity-50 bg-slate-50' : ''
                      }`}
                    >
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">
                          Piece 
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {alloc.piece_status}
                        </Badge>
                      </div>

                      <Input
                        type="number"
                        min="0"
                        max={maxReturn}
                        step="0.01"
                        value={pieceInputs[allocId] || ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          
                          if (v === "") {
                            setPieceInputs((prev) => ({
                              ...prev,
                              [allocId]: "",
                            }));
                            return;
                          }

                          const n = parseFloat(v);
                          if (!isNaN(n) && n >= 0) {
                            setPieceInputs((prev) => ({
                              ...prev,
                              [allocId]: v,
                            }));
                          }
                        }}
                        placeholder="0.00"
                        disabled={submitting || isFullyReturned}
                      />

                      <div className="text-xs text-muted-foreground">
                        {isFullyReturned ? (
                          <span className="text-green-600 font-medium">
                            ✓ Fully returned
                          </span>
                        ) : (
                          <>
                            Issued: {(alloc.issued_m || 0).toFixed(2)}m
                            {alloc.returned_m > 0 && (
                              <> • Already returned: {(alloc.returned_m || 0).toFixed(2)}m</>
                            )}
                            {" • "}
                            <span className="font-medium">
                              Can return: {maxReturn.toFixed(2)}m
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Total summary */}
              <div className="border-t pt-3 flex justify-between text-sm font-medium">
                <span>Total to return:</span>
                <span className="font-mono text-lg">
                  {totalReturnQty.toFixed(2)}m
                </span>
              </div>
            </div>
          )}

          {/* Note */}
          <div className="space-y-1">
            <label className="text-sm font-medium">
              Reason / Note <span className="text-muted-foreground">(optional)</span>
            </label>

            <Textarea
              rows={3}
              placeholder="Why are you returning this item?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 flex-shrink-0">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </Button>

          <Button
            onClick={handleSubmit}
            disabled={!canSubmit}
          >
            {submitting ? "Submitting…" : "Add to Cart"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}