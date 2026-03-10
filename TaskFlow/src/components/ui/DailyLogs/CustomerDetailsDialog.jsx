import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../shadcn_components/dialog";
import { Phone, Mail, MapPin } from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function CustomerDetailsDialog({
  open,
  onOpenChange,
  customerId,
  customerName,
}) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Reset state when dialog closes
  useEffect(() => {
    if (!open) {
      setCustomer(null);
      setError(null);
      setLoading(false);
    }
  }, [open]);

  // Fetch customer when dialog opens
  useEffect(() => {
    if (!open) return;

    setLoading(true);
    setError(null);

    fetch(`${BASE_URL}/get_customers.php`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load customers");
        return res.json();
      })
      .then((data) => {
        let found = null;

        // 1️⃣ Try to find by ID first (if available)
        if (customerId != null) {
          found = data.find(
            (c) => String(c.id) === String(customerId)
          );
        }

        // 2️⃣ Fallback to name matching (if ID not found or not provided)
        if (!found && customerName) {
          found = data.find(
            (c) => c.name === customerName
          );
        }

        if (!found) throw new Error("Customer not found");
        setCustomer(found);
      })
      .catch(() => {
        setCustomer(null);
        setError("Unable to load customer details.");
      })
      .finally(() => setLoading(false));
  }, [open, customerId, customerName]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Customer Details</DialogTitle>
        </DialogHeader>

        {loading && (
          <p className="text-sm text-muted-foreground">Loading...</p>
        )}

        {error && (
          <p className="text-sm text-red-600">{error}</p>
        )}

        {customer && (
          <div className="space-y-4 text-sm">
            <h2 className="text-xl font-semibold">{customer.name}</h2>

            {customer.phone && (
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4" />
                <a
                  href={`tel:${customer.phone}`}
                  className="text-blue-600 hover:underline"
                >
                  {customer.phone}
                </a>
              </div>
            )}

            {customer.email && (
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4" />
                <a
                  href={`mailto:${customer.email}`}
                  className="text-blue-600 hover:underline"
                >
                  {customer.email}
                </a>
              </div>
            )}

            {customer.address && (
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                <span>{customer.address}</span>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}