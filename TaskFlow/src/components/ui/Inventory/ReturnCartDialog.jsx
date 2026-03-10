import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Trash2, Loader2 } from "lucide-react";

export default function ReturnCartDialog({
  open,
  cart,
  setCart,
  onClose,
  onSubmit,
}) {
  const [loading, setLoading] = useState(false);

  const updateItem = (order_item_id, updates) => {
    setCart((prev) =>
      prev.map((i) =>
        i.order_item_id === order_item_id ? { ...i, ...updates } : i
      )
    );
  };

  const removeItem = (order_item_id) => {
    setCart((prev) => prev.filter((i) => i.order_item_id !== order_item_id));
  };

  const handleSubmit = async () => {
    if (loading || cart.length === 0) return;

    try {
      setLoading(true);
      await onSubmit();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !loading && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] sm:max-h-[85vh] flex flex-col p-0">
        <DialogHeader className="px-4 sm:px-6 pt-4 sm:pt-6 pb-4 border-b flex-shrink-0">
          <DialogTitle className="text-lg sm:text-xl">Return Cart</DialogTitle>
        </DialogHeader>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4">
          {cart.length === 0 ? (
            <div className="text-sm text-muted-foreground text-center py-8">
              No items in return cart.
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div
                  key={item.order_item_id}
                  className="flex flex-col sm:flex-row sm:items-start gap-3 p-4 border rounded-lg bg-muted/30"
                >
                  {/* Left: Product Info */}
                  <div className="flex-1 space-y-1">
                    <div className="font-medium text-sm sm:text-base break-words flex items-center gap-2">
                      {item.product_name}
                      {item.is_cable && (
                        <Badge variant="secondary" className="text-xs">
                          Cable
                        </Badge>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Order #{item.order_id}
                    </div>
                  </div>

                  {/* Right: Controls */}
                  <div className="flex items-center gap-2 sm:gap-3">
                    {/* Quantity Display (non-editable for cables with piece data) */}
                    {item.is_cable && item.cable_returns ? (
                      <div className="flex-shrink-0">
                        <label className="text-xs text-muted-foreground block mb-1">
                          Quantity
                        </label>
                        <div className="w-20 sm:w-24 px-3 py-2 border rounded-md bg-muted text-sm font-medium text-center">
                          {item.qty}m
                        </div>
                      </div>
                    ) : (
                      /* Editable Quantity for non-cables */
                      <div className="flex-shrink-0">
                        <label className="text-xs text-muted-foreground block sm:hidden mb-1">
                          Quantity
                        </label>
                        <Input
                          type="number"
                          min={1}
                          max={item.max}
                          value={item.qty}
                          onChange={(e) =>
                            updateItem(item.order_item_id, {
                              qty: Math.max(
                                1,
                                Math.min(item.max, Number(e.target.value) || 1)
                              ),
                            })
                          }
                          className="w-20 sm:w-24"
                          disabled={loading}
                        />
                      </div>
                    )}

                    {/* Note Input */}
                    <div className="flex-1 sm:flex-initial sm:w-48">
                      <label className="text-xs text-muted-foreground block sm:hidden mb-1">
                        Note
                      </label>
                      <Input
                        placeholder="Note (optional)"
                        value={item.note}
                        onChange={(e) =>
                          updateItem(item.order_item_id, { note: e.target.value })
                        }
                        className="w-full"
                        disabled={loading}
                      />
                    </div>

                    {/* Delete Button */}
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => removeItem(item.order_item_id)}
                      className="flex-shrink-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                      disabled={loading}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Fixed Footer */}
        <div className="flex-shrink-0 flex flex-col-reverse sm:flex-row justify-end gap-2 px-4 sm:px-6 pb-4 sm:pb-6 pt-4 border-t bg-background">
          <Button 
            variant="outline" 
            onClick={onClose}
            className="w-full sm:w-auto"
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            disabled={cart.length === 0 || loading}
            onClick={handleSubmit}
            className="w-full sm:w-auto"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? "Submitting..." : "Submit Return Request"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}