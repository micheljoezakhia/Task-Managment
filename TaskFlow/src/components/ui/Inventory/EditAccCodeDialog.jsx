import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Input } from "@/components/ui/shadcn_components/input";
import { Button } from "@/components/ui/shadcn_components/button";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

async function formPost(url, bodyObj = {}) {
  const form = new URLSearchParams();
  Object.entries(bodyObj).forEach(([k, v]) => form.append(k, v ?? ""));
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    credentials: "include",
    body: form.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || "Request failed");
  }
  return data;
}

export default function EditAccCodeDialog({ open, onOpenChange, product, onSaved }) {
  const [accCode, setAccCode] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (product) {
      setAccCode(product.acc_code ?? "");
    }
  }, [product]);

  async function handleSave() {
    if (!accCode || !/^\d+$/.test(accCode)) {
      toast.error("Acc Code must be a number.");
      return;
    }

    try {
      setSaving(true);

      await formPost(`${BASE_URL}/update_product_acc_code.php`, {
        product_id: product.id,
        acc_code: accCode,
      });

      toast.success("Acc Code updated");
      onSaved?.(product.id, parseInt(accCode, 10));
      onOpenChange(false);
    } catch (e) {
      toast.error(e.message || "Failed to update Acc Code");
    } finally {
      setSaving(false);
    }
  }

  if (!product) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Accounting Code</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <p className="text-xs text-muted-foreground">Product</p>
            <p className="font-medium">{product.name}</p>
          </div>

          <div>
            <p className="text-xs text-muted-foreground mb-1">Acc Code</p>
            <Input
              value={accCode}
              onChange={(e) => setAccCode(e.target.value)}
              inputMode="numeric"
              placeholder="Enter accounting code"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
