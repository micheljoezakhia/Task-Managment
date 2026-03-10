import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Loader2 } from "lucide-react";

export default function RejectItemDialog({ open, onClose, onSubmit }) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setReason("");
      setLoading(false);
    }
  }, [open]);

  const handleReject = async () => {
    if (loading) return;

    try {
      setLoading(true);
      await onSubmit(reason); // supports async or sync
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reject line</DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          <Textarea
            rows={3}
            placeholder="Reason (optional)"
            value={reason}
            disabled={loading}
            onChange={(e) => setReason(e.target.value)}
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
            variant="destructive"
            onClick={handleReject}
            disabled={loading}
          >
            {loading && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            {loading ? "Rejecting..." : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
