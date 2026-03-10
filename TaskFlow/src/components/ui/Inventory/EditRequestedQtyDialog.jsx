import React, { useEffect, useState } from "react";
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

export default function EditRequestedQtyDialog({
  open,
  current,
  min,
  onClose,
  onSubmit,
}) {
  const [qty, setQty] = useState(current);
  const [loading, setLoading] = useState(false);

  // Reset when dialog opens/closes or current changes
  useEffect(() => {
    if (open) {
      setQty(current);
      setLoading(false);
    }
  }, [open, current]);

  const handleSave = async () => {
    if (loading) return;

    try {
      setLoading(true);
      await onSubmit(qty); // async or sync safe
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Requested Quantity</DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          <div className="text-sm text-muted-foreground">
            Cannot be less than already issued ({min})
          </div>

          <Input
            type="number"
            min={min}
            value={qty}
            disabled={loading}
            onChange={(e) => setQty(Number(e.target.value))}
          />
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </Button>

          <Button
            onClick={handleSave}
            disabled={loading || qty < min}
          >
            {loading && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {loading ? "Saving..." : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
