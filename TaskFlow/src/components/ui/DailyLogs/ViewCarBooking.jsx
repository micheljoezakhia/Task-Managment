import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

function InfoRow({ label, value }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-right">{value ?? "—"}</span>
    </div>
  );
}

/**
 * Props:
 * - open: boolean
 * - onClose: () => void
 * - taskId: number
 * - authHeaders?: object
 * - onFoundBooking?: (booking) => void
 * - onCreateRequest?: () => void
 */
export default function ViewCarBooking({
  open,
  onClose,
  taskId,
  authHeaders = {},
  onFoundBooking,
  onCreateRequest,
}) {
  const [loading, setLoading] = React.useState(false);
  const [booking, setBooking] = React.useState(null);
  const [error, setError] = React.useState(null);

  // NEW: mileage form state
  const [showMileageForm, setShowMileageForm] = React.useState(false);
  const [newMileage, setNewMileage] = React.useState("");
  const [logDate, setLogDate] = React.useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const mileageLine =
    booking?.latest_mileage != null
      ? `${Number(booking.latest_mileage).toLocaleString()} km${
          booking.latest_mileage_date ? ` (as of ${booking.latest_mileage_date})` : ""
        }`
      : null;

  // --- fetch (hoisted so we can reuse after saving mileage) ---
  const fetchBooking = React.useCallback(async () => {
    if (!taskId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_URL}/task_car_bookings.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({ task_id: taskId }),
      });
      const data = await res.json();

      if (data?.success && Array.isArray(data.items) && data.items.length) {
        const active =
          data.items.find((b) => b.status === "Confirmed" || b.status === "Pending") ||
          data.items[0];
        setBooking(active);
        onFoundBooking?.(active);
      } else {
        setBooking(null);
      }
    } catch (e) {
      setError(e?.message || "Failed to load booking.");
    } finally {
      setLoading(false);
    }
  }, [taskId, authHeaders, onFoundBooking]);

  // fetch on open
  React.useEffect(() => {
    if (!open) return;
    fetchBooking();
  }, [open, fetchBooking]);

  const carLine = booking
    ? [booking.car_name || `#${booking.car_id}`, booking.car_number ? `• ${booking.car_number}` : null]
        .filter(Boolean)
        .join(" ")
    : "";

  // --- save mileage ---
  async function handleSaveMileage() {
    if (!booking?.car_id) return toast.error("No car found on this booking.");
    if (!newMileage) return toast.error("Please enter a mileage.");
    const parsed = parseInt(newMileage, 10);
    if (Number.isNaN(parsed) || parsed < 0) return toast.error("Mileage must be a positive number.");

    // Optional safety: prevent mileage going backwards
    if (booking.latest_mileage != null && parsed < Number(booking.latest_mileage)) {
      const go = confirm(
        `Entered mileage (${parsed}) is less than the latest recorded (${booking.latest_mileage}). Continue?`
      );
      if (!go) return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/add_mileage.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders },
        body: JSON.stringify({
          car_id: booking.car_id,
          mileage: parsed,
          log_date: logDate, // YYYY-MM-DD
          notes,
        }),
      });
      const data = await res.json();
      if (data?.success) {
        // reset form + refresh the booking so mileage updates inline
        setShowMileageForm(false);
        setNewMileage("");
        setNotes("");
        await fetchBooking();
      } else {
        toast.error("Failed to save mileage: " + (data?.error || "Unknown error"));
      }
    } catch (e) {
      toast.error("Failed to save mileage: " + e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle>Car Booking</DialogTitle>
          <DialogDescription>
            {loading ? "Loading..." : "Details linked to this task."}
          </DialogDescription>
        </DialogHeader>

        {!loading && error && <p className="text-sm text-red-600">{error}</p>}

        {!loading && booking && (
          <div className="space-y-3 mt-2">
            <InfoRow label="Booking ID" value={booking.booking_id} />
            <InfoRow label="Status" value={booking.status} />
            <InfoRow label="Car" value={carLine} />
            <InfoRow label="Mileage" value={mileageLine} />
            <InfoRow label="Project" value={booking.project} />
            <InfoRow label="Start date" value={booking.start_date} />
            <InfoRow label="End date" value={booking.end_date} />
            <InfoRow label="Requested by" value={booking.username} />
            <InfoRow
              label="Driver"
              value={booking.driver_username || (booking.driver_id ? `#${booking.driver_id}` : "—")}
            />
            <InfoRow label="Created at" value={(booking.created_at || "").replace("T", " ")} />

            {/* --- Update Mileage toggle & form --- */}
            <div className="pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowMileageForm((v) => !v)}
              >
                {showMileageForm ? "Cancel" : "Update Mileage"}
              </Button>

              {showMileageForm && (
                <div className="mt-3 space-y-2 border rounded-lg p-3">
                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Mileage (km)</label>
                    <input
                      type="number"
                      className="w-full border rounded-md px-2 py-1"
                      placeholder="Enter new mileage"
                      value={newMileage}
                      onChange={(e) => setNewMileage(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Log date</label>
                    <input
                      type="date"
                      className="w-full border rounded-md px-2 py-1"
                      value={logDate}
                      onChange={(e) => setLogDate(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">Notes (optional)</label>
                    <textarea
                      className="w-full border rounded-md px-2 py-1"
                      rows={2}
                      placeholder="Any notes…"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>

                  <Button className="w-full" disabled={saving} onClick={handleSaveMileage}>
                    {saving ? "Saving..." : "Save Mileage"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}

        {!loading && !error && !booking && (
          <div className="mt-2">
            <p className="text-sm text-muted-foreground mb-4">No booking found for this task.</p>
            <Button className="w-full" onClick={() => onCreateRequest?.()}>
              Book Car
            </Button>
          </div>
        )}

        <DialogFooter className="mt-6">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
