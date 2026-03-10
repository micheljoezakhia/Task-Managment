import * as React from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/shadcn_components/dialog";
import { Input } from "@/components/ui/shadcn_components/input";
import { Label } from "@/components/ui/shadcn_components/label";
import { toast } from "sonner";

export default function NewCustomerDialog({
  open,
  onOpenChange,
  baseUrl,
  endpoint = "/add_customer.php",
  onCreated,
}) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleSubmit(e) {
  e?.preventDefault?.();

  if (!name.trim()) {
    toast.error("Customer name is required");
    return;
  }

  if (submitting) return;

  setSubmitting(true);
  try {
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
      }),
    });

    const j = await res.json();

    if (res.ok && j?.success && j?.id) {
      toast.success("Customer added successfully");

      onCreated?.({
        id: j.id,
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
      });

      setName("");
      setEmail("");
      setPhone("");
      setAddress("");
      onOpenChange?.(false);
    } else {
      toast.error(j?.error || "Failed to add customer");
    }
  } catch {
    toast.error("Network error while adding customer");
  } finally {
    setSubmitting(false);
  }
}

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add new customer</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-2">
            <Label htmlFor="cust-name">Name *</Label>
            <Input id="cust-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cust-email">Email</Label>
            <Input id="cust-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cust-phone">Phone</Label>
            <Input id="cust-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="cust-address">Address</Label>
            <Input id="cust-address" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange?.(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
