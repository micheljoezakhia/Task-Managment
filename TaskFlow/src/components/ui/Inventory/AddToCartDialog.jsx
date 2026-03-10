import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Textarea } from "../shadcn_components/textarea";

export default function AddToCartDialog({
  open,
  onOpenChange,
  product,
  initialQty = 1,
  onConfirm,
}) {
  const [qty, setQty] = useState(String(initialQty));
  const [notes, setNotes] = useState("");

  const qtyRef = useRef(null);

  useEffect(() => {
    setQty(String(initialQty));
    setNotes("");
  }, [initialQty, product?.id]);

  // Auto-focus qty when dialog opens (nice UX)
  useEffect(() => {
    if (open) {
      // slight delay to ensure dialog mounted
      setTimeout(() => qtyRef.current?.focus(), 50);
    }
  }, [open]);

  const parsedQty = useMemo(() => {
    const n = Number(qty);
    return Number.isFinite(n) ? n : 0;
  }, [qty]);

  const canConfirm = !!product && parsedQty >= 0.01;

  const dec = () => {
    const n = Number(qty);
    const next = Number.isFinite(n) ? n - 1 : 1;
    setQty(String(Math.max(0.01, next)));
  };

  const inc = () => {
    const n = Number(qty);
    const next = Number.isFinite(n) ? n + 1 : 1;
    setQty(String(Math.max(0.01, next)));
  };

  const normalizeQty = () => {
    const n = Number(qty);
    if (!Number.isFinite(n) || n <= 0) {
      setQty("1");
    } else {
      // keep numeric string clean
      setQty(String(n));
    }
  };

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirm(parsedQty, notes?.trim() || "");
    onOpenChange(false);
  };

  const stockText =
    product?.quantity != null
      ? Number(product.quantity).toLocaleString()
      : "-";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle className="text-base">
            {product ? "Add to cart" : "Add to cart"}
          </DialogTitle>

          {product ? (
            <div className="mt-2">
              <div className="font-medium leading-tight">{product.name}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {product.brand} • {product.category}
                {product.subcategory ? ` • ${product.subcategory}` : ""} • In
                Stock: {stockText}
              </div>
            </div>
          ) : (
            <div className="text-xs text-muted-foreground mt-2">
              Select a product first.
            </div>
          )}
        </DialogHeader>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {/* Qty */}
          <div className="space-y-2">
            <div className="text-sm font-medium">Quantity</div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-10"
                onClick={dec}
                disabled={!product}
                aria-label="Decrease quantity"
              >
                -
              </Button>

              <Input
                ref={qtyRef}
                value={qty}
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                disabled={!product}
                onChange={(e) => setQty(e.target.value)}
                onBlur={normalizeQty}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleConfirm();
                }}
                className="text-center tabular-nums"
              />

              <Button
                type="button"
                variant="outline"
                className="w-10"
                onClick={inc}
                disabled={!product}
                aria-label="Increase quantity"
              >
                +
              </Button>
            </div>

            {!canConfirm && product && (
              <div className="text-xs text-destructive">
                Quantity must be at least 0.01
              </div>
            )}
          </div>

          {/* Notes (below qty, clean) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium">Notes</div>
            </div>

            <Textarea
              placeholder="Optional"
              value={notes}
              disabled={!product}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-4 border-t flex justify-between gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>

          <Button
            disabled={!canConfirm}
            onClick={handleConfirm}
          >
            Add to cart
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
