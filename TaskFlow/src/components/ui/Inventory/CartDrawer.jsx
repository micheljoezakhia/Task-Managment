import React, { useMemo, useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Trash2 } from "lucide-react";
import { useInventoryCart } from "./InventoryCartContext";
import { useAuth } from "@/hooks/useAuth";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { toast } from "sonner";
import { triggerNotificationRefresh } from "@/utils/notificationTrigger";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

/* ----------------------------------------
   Plain HTML Qty Input (FIXED)
---------------------------------------- */
function QtyInput({ productId, qty, setQty }) {
  const [value, setValue] = useState(String(qty));

  useEffect(() => {
    setValue(String(qty));
  }, [qty]);

  return (
    <input
      type="number"
      step="0.01"
      min="0.01"
      className="w-20 text-center border rounded-md px-2 py-1 text-sm"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => {
        const n = Number(value);
        if (!Number.isFinite(n) || n <= 0) {
          setValue("1");
          setQty(productId, 1);
        } else {
          setQty(productId, n);
        }
      }}
    />
  );
}

/* ----------------------------------------
   Cart Dialog
---------------------------------------- */
export default function CartDialog({
  open,
  onOpenChange,
  orderType,          
  aftersalesId,    
  selectedProjectId,
  selectedProjectName,
  selectedDistributionId,
  selectedDistributionName,
  selectedAfterSalesName,

  selectedUserId,
  selectedUsername,
}) {

  const cart = useInventoryCart();
  const { authHeaders } = useAuth();

  const [busy, setBusy] = useState(false);

  const subtotalItems = useMemo(
    () => cart.items.reduce((s, i) => s + i.qty, 0),
    [cart.items]
  );

const order_type = orderType || "PROJECT";


  const createOrder = async () => {
  if (busy) return;

  // =========================
  // VALIDATION (toast only)
  // =========================
  if (!selectedUserId) {
    toast.error("User is required");
    return;
  }

  if (cart.items.length === 0) {
    toast.error("At least one item is required");
    return;
  }

  if (order_type === "PROJECT" && !selectedProjectId) {
    toast.error("Project is required");
    return;
  }

  if (order_type === "DISTRIBUTION" && !selectedDistributionId) {
    toast.error("Customer is required");
    return;
  }

  if (order_type === "AFTER_SALES" && !aftersalesId) {
    toast.error("After-sales ticket is required");
    return;
  }

  // =========================
  // SUBMIT
  // =========================
  setBusy(true);
  try {
    const items = cart.items.map((i) => ({
      product_id: i.product.id,
      quantity: Number(Number(i.qty).toFixed(6)),
      notes: i.notes || undefined,
    }));

    const res = await fetch(`${BASE_URL}/create_order.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      credentials: "include",
      body: JSON.stringify({
        user_id: selectedUserId,
        order_type, // PROJECT | DISTRIBUTION | AFTER_SALES
        project_id:
          order_type === "PROJECT" ? selectedProjectId : null,
        distribution_id:
          order_type === "DISTRIBUTION" ? selectedDistributionId : null,
        aftersales_id:
          order_type === "AFTER_SALES" ? aftersalesId : null,
        items,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data?.success === false) {
      throw new Error(data?.error || "Failed to create order");
    }

    cart.clear();
    onOpenChange(false);

    toast.success("Order created successfully");
    triggerNotificationRefresh();
  } catch (e) {
    toast.error(e.message || "Failed to create order");
  } finally {
    setBusy(false);
  }
};

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-6">
        <DialogHeader>
          <DialogTitle>Cart ({subtotalItems})</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
          {cart.items.length === 0 ? (
            <div className="text-muted-foreground text-sm">
              Your cart is empty.
            </div>
          ) : (
            cart.items.map((i) => (
              <div
                key={i.product.id}
                className="border rounded-xl p-4 flex items-start gap-3"
              >
                <div className="flex-1">
                  <div className="font-medium">{i.product.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {i.product.brand} • {i.product.category} • On hand:{" "}
                    {i.product.quantity}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">Qty</span>
                      <QtyInput
                        productId={i.product.id}
                        qty={i.qty}
                        setQty={cart.setQty}
                      />
                    </div>

                    <Textarea
                      placeholder="Notes (optional)"
                      value={i.notes || ""}
                      onChange={(e) =>
                        cart.setNotes(i.product.id, e.target.value)
                      }
                      rows={2}
                      className="col-span-2"
                    />
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => cart.remove(i.product.id)}
                >
                  <Trash2 size={18} />
                </Button>
              </div>
            ))
          )}

          <Input value={selectedUsername || ""} readOnly placeholder="User" />

          {order_type === "PROJECT" && (
            <Input value={selectedProjectName || ""} readOnly placeholder="Project" />
          )}
          {order_type === "DISTRIBUTION" && (
            <Input value={selectedDistributionName || ""} readOnly placeholder="Customer" />
          )}
          {order_type === "AFTER_SALES" && (
            <Input
              value={selectedAfterSalesName || "After-Sales Order"}
              readOnly
              placeholder="After-sales Ticket"
            />
          )}
        </div>
<DialogFooter className="mt-4 flex justify-between items-center gap-2">
  {/* LEFT ACTIONS */}
  <div className="flex gap-2">
    <Button
      variant="outline"
      onClick={() => onOpenChange(false)}
      disabled={busy}
    >
      Cancel
    </Button>

    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="destructive"
          disabled={busy || cart.items.length === 0}
          className="gap-2"
        >
          <Trash2 size={16} />
          Clear Cart
        </Button>
      </AlertDialogTrigger>

      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear entire cart?</AlertDialogTitle>
          <AlertDialogDescription>
            This will remove all items from your cart. This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
<AlertDialogAction
  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
  onClick={() => {
cart.clear();
toast.success("Cart cleared", {
  description: "All items have been removed from the cart.",
});
  }}
>
  Clear Cart
</AlertDialogAction>


        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>

  {/* RIGHT ACTION */}
  <Button
    onClick={createOrder}
    disabled={busy || cart.items.length === 0}
  >
    {busy ? "Creating..." : "Create Order"}
  </Button>
</DialogFooter>

      </DialogContent>
    </Dialog>
  );
}