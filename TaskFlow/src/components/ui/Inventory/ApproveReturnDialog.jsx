import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Label } from "@/components/ui/shadcn_components/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

export default function ApproveReturnDialog({
  open,
  request,
  onClose,
  onApproved,
}) {
  const [approvedQty, setApprovedQty] = useState(request?.requested_qty || 0);
  const [loading, setLoading] = useState(false);
  
  // Cable-specific state - piece inputs for partial approval
  const [pieceInputs, setPieceInputs] = useState(() => {
    if (!request?.is_cable || !request?.cable_allocations) return {};
    
    const inputs = {};
    request.cable_allocations.forEach((alloc) => {
      inputs[alloc.allocation_id] = alloc.returned_m; // Default to requested amount
    });
    return inputs;
  });

  const isCable = request?.is_cable || false;

  // Calculate total for cables
  const totalApprovalQty = isCable
    ? Object.values(pieceInputs).reduce(
        (sum, val) => sum + (parseFloat(val) || 0),
        0
      )
    : approvedQty;

  const handleApprove = async () => {
    if (loading) return;

    try {
      setLoading(true);

      const payload = {
        request_id: request.id,
        approved_by: 1, // TODO: Get from auth
        action: "APPROVE",
      };

      if (isCable && request.cable_allocations) {
        // Build cable_returns from piece inputs
        const cable_returns = request.cable_allocations
          .map((alloc) => {
            const returned_m = parseFloat(pieceInputs[alloc.allocation_id] || 0);
            
            if (returned_m <= 0) return null;
            
            if (returned_m > alloc.returned_m) {
              throw new Error(
                `Cannot approve ${returned_m}m for piece (requested: ${alloc.returned_m.toFixed(2)}m)`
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
          throw new Error("At least one piece must have approval quantity");
        }

        payload.cable_returns = cable_returns;
        payload.approved_qty = totalApprovalQty;
      } else {
        payload.approved_qty = approvedQty;
      }

      const res = await fetch(`${BASE_URL}/approve_project_return_request.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || data?.success === false) {
        throw new Error(data?.error || "Failed to approve return");
      }

      toast.success(data.message || "Return request approved");
      await onApproved?.();
    } catch (error) {
      toast.error(error.message || "Failed to approve return");
    } finally {
      setLoading(false);
    }
  };

  if (!request) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Approve Return Request</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto flex-1 px-1">
          {/* Order Context */}
          {request.order_id && (
            <div className="bg-muted/30 p-3 rounded-lg space-y-1 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">From Order:</span>
                <Badge variant="outline">#{request.order_id}</Badge>
                <span className="text-muted-foreground">{request.order_date}</span>
              </div>
            </div>
          )}

          {/* Project & Product Info */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground block">Project</span>
              <div className="font-medium">{request.project_name}</div>
            </div>
            <div>
              <span className="text-muted-foreground block">Product</span>
              <div className="font-medium flex items-center gap-2">
                {request.product_name}
                {isCable && (
                  <Badge variant="secondary" className="text-xs">
                    Cable
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Requester & Note */}
          <div className="space-y-2 text-sm">
            <div>
              <span className="text-muted-foreground">Requested by:</span>{" "}
              <span className="font-medium">{request.requested_by_name}</span>
            </div>
            {request.note && (
              <div className="bg-muted/30 p-3 rounded-md">
                <div className="text-muted-foreground text-xs mb-1">Note:</div>
                <div>{request.note}</div>
              </div>
            )}
          </div>

          <div className="border-t pt-4" />

          {/* NON-CABLE: Simple Quantity Approval */}
          {!isCable && (
            <div className="space-y-3">
              <div className="text-sm">
                <span className="text-muted-foreground">Requested quantity:</span>{" "}
                <span className="font-medium">{request.requested_qty}</span>
              </div>

              <div className="space-y-2">
                <Label>Approve quantity</Label>
                <Input
                  type="number"
                  min={0}
                  max={request.requested_qty}
                  step="0.01"
                  value={approvedQty}
                  onChange={(e) =>
                    setApprovedQty(
                      Math.min(
                        request.requested_qty,
                        Math.max(0, Number(e.target.value))
                      )
                    )
                  }
                  disabled={loading}
                />
                <div className="text-xs text-muted-foreground">
                  You can approve a partial amount if needed
                </div>
              </div>
            </div>
          )}

          {/* CABLE: Per-Piece Approval */}
          {isCable && request.cable_allocations && (
            <div className="space-y-3">
              <div className="text-sm">
                <span className="text-muted-foreground">Total requested:</span>{" "}
                <span className="font-medium">{request.requested_qty.toFixed(2)}m</span>
              </div>

              <Label>Approve meters per piece</Label>
              
              <div className="space-y-2 max-h-[300px] overflow-y-auto border rounded-md p-3">
                {request.cable_allocations.map((alloc) => {
                  const requestedM = alloc.returned_m;
                  const allocId = alloc.allocation_id;

                  return (
                    <div
                      key={allocId}
                      className="border rounded-md p-3 space-y-2"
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
                        max={requestedM}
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
                        disabled={loading}
                      />

                      <div className="text-xs text-muted-foreground space-y-1">
                        <div>
                          Requested: <span className="font-medium">{requestedM.toFixed(2)}m</span>
                        </div>
                        <div>
                          Originally issued: {alloc.issued_m.toFixed(2)}m
                          {" • "}
                          Already returned: {alloc.allocation_returned_m.toFixed(2)}m
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Total approval summary */}
              <div className="border-t pt-3 flex justify-between text-sm font-medium">
                <span>Total approval:</span>
                <span className="font-mono text-lg">
                  {totalApprovalQty.toFixed(2)}m
                </span>
              </div>
              
              {totalApprovalQty < request.requested_qty && (
                <div className="text-xs text-amber-600">
                  ⚠️ Partial approval - remaining {(request.requested_qty - totalApprovalQty).toFixed(2)}m will create a new pending request
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 flex-shrink-0">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>

          <Button
            onClick={handleApprove}
            disabled={loading || totalApprovalQty <= 0}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? "Processing..." : "Approve Return"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}