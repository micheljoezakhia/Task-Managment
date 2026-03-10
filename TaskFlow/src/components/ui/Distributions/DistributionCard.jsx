import React, { useState } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/shadcn_components/card";
import { Badge } from "@/components/ui/shadcn_components/badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Calendar,
  DollarSign,
  Package,
  Trash2,
  Plus,
  Pencil,
  FileText,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";
import EditDistributionProducts from "./EditDistributionCard";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Label } from "@/components/ui/shadcn_components/label";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const accountingStatusMap = {
  pending:         { label: "Acct. Pending",   variant: "secondary" },
  invoice_written: { label: "Invoice Written",  variant: "outline"   },
  customer_signed: { label: "Cust. Signed",     variant: "default"   },
};

/* ─────────────────────────────────────────────────────────────────
   DescriptionCell — collapses long descriptions with show more/less
───────────────────────────────────────────────────────────────── */
function DescriptionCell({ text }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > 120;

  return (
    <div className="flex items-start gap-2.5">
      <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-100 text-purple-600 shrink-0">
        <FileText className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground mb-0.5">Description</p>
        <p
          className={`text-sm font-medium break-words ${
            !expanded && isLong ? "line-clamp-2" : ""
          }`}
        >
          {text}
        </p>
        {isLong && (
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-xs text-primary mt-0.5 hover:underline focus:outline-none"
          >
            {expanded ? "Show less" : "Show more"}
          </button>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────
   Main DistributionCard
───────────────────────────────────────────────────────────────── */
export default function DistributionCard({ dist, onStatusChange, onDelete, onRefresh }) {
  const [showEditProducts, setShowEditProducts] = useState(false);
  const [products,         setProducts]         = useState(dist.products || []);
  const [accountingStatus, setAccountingStatus] = useState(dist.accounting_status || "pending");
  const [savingAccounting, setSavingAccounting] = useState(false);

  const [isEditing,     setIsEditing]     = useState(false);
  const [savingEdit,    setSavingEdit]    = useState(false);
  const [newAttachment, setNewAttachment] = useState(null);

  const [editForm, setEditForm] = useState({
    description:  dist.description  || "",
    total_amount: dist.total_amount || 0,
    status:       dist.status,
  });

  const [showConfirmDialog,   setShowConfirmDialog]   = useState(false);
  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [showDeleteDialog,    setShowDeleteDialog]    = useState(false);

  /* ── Helpers ── */
  const getStatusVariant = (status) => {
    switch (status) {
      case "pending":   return "secondary";
      case "won":       return "default";
      case "delivered": return "outline";
      case "cancelled": return "destructive";
      default:          return "secondary";
    }
  };

  const attachmentUrl = dist.attachment_path
    ? `${BASE_URL}/download_distribution_attachment.php?id=${dist.id}`
    : null;

  const attachmentLabel = dist.original_filename || "View Attachment";

  /* ── Status change ── */
  const handleStatusChangeRequest = (newStatus) => {
    const currentStatus = isEditing ? editForm.status : dist.status;
    if (currentStatus === "pending" && newStatus === "won") {
      setPendingStatusChange(newStatus);
      setShowConfirmDialog(true);
    } else {
      if (isEditing) {
        setEditForm((p) => ({ ...p, status: newStatus }));
      } else {
        handleStatusChange(newStatus);
      }
    }
  };

  const handleConfirmStatusChange = () => {
    if (isEditing) {
      setEditForm((p) => ({ ...p, status: pendingStatusChange }));
    } else {
      handleStatusChange(pendingStatusChange);
    }
    setShowConfirmDialog(false);
    setPendingStatusChange(null);
  };

  const handleCancelStatusChange = () => {
    setShowConfirmDialog(false);
    setPendingStatusChange(null);
  };

  /* ── Delete ── */
  const handleDeleteRequest = ()  => setShowDeleteDialog(true);
  const handleConfirmDelete = ()  => { if (onDelete) onDelete(dist.id); setShowDeleteDialog(false); };
  const handleCancelDelete  = ()  => setShowDeleteDialog(false);

  /* ── Status (existing) ── */
  const handleStatusChange = (newStatus) => {
    if (onStatusChange) onStatusChange(dist.id, newStatus);
  };

  /* ── Accounting status ── */
  const handleAccountingStatusChange = async (newStatus) => {
    if (savingAccounting || newStatus === accountingStatus) return;
    setSavingAccounting(true);
    setAccountingStatus(newStatus);
    try {
      const fd = new FormData();
      fd.append("distribution_id", dist.id);
      fd.append("accounting_status", newStatus);
      const res  = await fetch(`${BASE_URL}/update_distribution_accounting.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      toast.success("Accounting status updated");
      onRefresh?.();
    } catch (err) {
      toast.error(err.message || "Failed to update accounting status");
      setAccountingStatus(dist.accounting_status || "pending");
    } finally {
      setSavingAccounting(false);
    }
  };

  const handleUpdateProducts = (updatedProducts) => {
    setProducts(updatedProducts);
    setShowEditProducts(false);
    onRefresh?.();
  };

  /* ── Save edit ── */
  const handleSaveEdit = async () => {
    if (savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`${BASE_URL}/edit_distributions.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action:       "edit",
          id:           dist.id,
          customer_id:  dist.customer_id,
          status:       editForm.status,
          description:  editForm.description,
          total_amount: parseFloat(editForm.total_amount),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      if (newAttachment) {
        const fd = new FormData();
        fd.append("distribution_id", dist.id);
        fd.append("file", newAttachment);
        const up     = await fetch(`${BASE_URL}/upload_distribution_attachment.php`, { method: "POST", body: fd });
        const upData = await up.json();
        if (!upData.success) throw new Error(upData.message);
      }

      toast.success("Distribution updated");
      onRefresh?.();
      setIsEditing(false);
      setNewAttachment(null);
    } catch (err) {
      toast.error(err.message || "Failed to save changes");
    } finally {
      setSavingEdit(false);
    }
  };

  /* ── Render ── */
  return (
    <>
      <Card
        data-editing={isEditing || undefined}
        className="group hover:shadow-lg transition-all duration-200 border hover:border-primary/50 h-full flex flex-col bg-accent/30 hover:bg-accent/50 data-[editing]:col-span-full"
      >
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            {/* Customer name — clamped to 2 lines, full name on hover */}
            <CardTitle
              className="text-base font-bold group-hover:text-primary transition-colors leading-tight line-clamp-2 min-w-0"
              title={dist.customer_name}
            >
              {dist.customer_name || "Unknown Customer"}
            </CardTitle>

            <div className="flex gap-1 shrink-0">
              {!isEditing && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 hover:bg-background"
                  onClick={() => setIsEditing(true)}
                  aria-label="Edit Distribution"
                >
                  <Pencil size={15} />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 hover:bg-background text-destructive hover:text-destructive"
                onClick={handleDeleteRequest}
                aria-label="Delete Distribution"
              >
                <Trash2 size={15} />
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col gap-3 pt-0">
          <div className="space-y-2.5">

            {/* Order Date */}
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-amber-100 text-amber-600 shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground mb-0.5">Order Date</p>
                <p className="text-sm font-medium">{dist.order_date}</p>
              </div>
            </div>

            {/* Total Amount */}
            <div className="flex items-center gap-2.5">
              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-green-100 text-green-600 shrink-0">
                <DollarSign className="w-3.5 h-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground mb-0.5">Total Amount</p>
                {isEditing ? (
                  <Input
                    type="number"
                    step="0.01"
                    value={editForm.total_amount}
                    onChange={(e) => setEditForm((p) => ({ ...p, total_amount: e.target.value }))}
                    className="h-7 w-28 text-sm"
                  />
                ) : (
                  <p className="text-sm font-medium">${Number(dist.total_amount || 0).toFixed(2)}</p>
                )}
              </div>
            </div>

            {/* Status Badges — flex-wrap prevents overflow at narrow widths */}
            <div className="flex items-center gap-1.5 pt-1 flex-wrap">
              <Select
                value={accountingStatus}
                onValueChange={handleAccountingStatusChange}
                disabled={savingAccounting}
              >
                <SelectTrigger className="w-auto h-auto p-0 border-0 hover:bg-transparent">
                  <Badge
                    variant={accountingStatusMap[accountingStatus]?.variant || "secondary"}
                    className="font-medium cursor-pointer text-xs"
                  >
                    {accountingStatusMap[accountingStatus]?.label || "Acct. Pending"}
                  </Badge>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Accounting Pending</SelectItem>
                  <SelectItem value="invoice_written">Invoice Written</SelectItem>
                  <SelectItem value="customer_signed">Customer Signed</SelectItem>
                </SelectContent>
              </Select>

              <Select
                value={isEditing ? editForm.status : dist.status}
                onValueChange={handleStatusChangeRequest}
              >
                <SelectTrigger className="w-auto h-auto p-0 border-0 hover:bg-transparent">
                  <Badge
                    variant={getStatusVariant(isEditing ? editForm.status : dist.status)}
                    className="font-medium cursor-pointer text-xs"
                  >
                    {isEditing ? editForm.status : dist.status}
                  </Badge>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="won">Won</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* ── Edit Mode Fields ── */}
            {isEditing && (
              <div className="space-y-3 pt-2 border-t">
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-gray-700">Description</Label>
                  <Textarea
                    value={editForm.description}
                    onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                    className="min-h-[72px] text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-gray-700">
                    Attachment{" "}
                    {dist.attachment_path && (
                      <span className="text-xs text-muted-foreground font-normal">
                        (uploading replaces existing)
                      </span>
                    )}
                  </Label>
                  {newAttachment && (
                    <p className="text-xs text-muted-foreground">Selected: {newAttachment.name}</p>
                  )}
                  <Input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.xlsx,.xls,.csv"
                    onChange={(e) => setNewAttachment(e.target.files?.[0] || null)}
                    className="text-sm"
                  />
                </div>

                <div className="flex gap-2 pt-1">
                  <Button onClick={handleSaveEdit} disabled={savingEdit} size="sm">
                    {savingEdit ? "Saving…" : "Save"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={savingEdit}
                    onClick={() => {
                      setIsEditing(false);
                      setNewAttachment(null);
                      setEditForm({
                        description:  dist.description  || "",
                        total_amount: dist.total_amount || 0,
                        status:       dist.status,
                      });
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {/* ── Description (View Mode) — collapsible for long text ── */}
            {!isEditing && dist.description && (
              <DescriptionCell text={dist.description} />
            )}

            {/* ── Attachment (View Mode) ── */}
            {!isEditing && attachmentUrl && (
              <div className="flex items-center gap-2.5">
                <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-blue-100 text-blue-600 shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-muted-foreground mb-0.5">Attachment</p>
                  <a
                    href={attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-medium text-primary hover:underline inline-flex items-center gap-1 truncate max-w-full"
                    title={attachmentLabel}
                  >
                    <span className="truncate">{attachmentLabel}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* ── Products Section ── */}
          {showEditProducts ? (
            <div className="mt-3">
              <EditDistributionProducts
                dist={{ ...dist, products }}
                onClose={() => setShowEditProducts(false)}
                onUpdate={handleUpdateProducts}
              />
            </div>
          ) : (
            <div className="space-y-2 mt-auto pt-3">
              <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Package className="w-4 h-4" /> Products ({products.length})
              </div>

              {/* Capped height — scrollable when products overflow */}
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5 scrollbar-thin">
                {products.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between border rounded-lg px-3 py-2 hover:shadow-sm transition-shadow gap-2"
                  >
                    <span
                      className="text-sm font-medium truncate"
                      title={p.product_name}
                    >
                      {p.product_name}
                    </span>
                    <Badge variant="outline" className="shrink-0 text-xs">
                      Qty: {p.quantity}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-auto pt-3 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowEditProducts((prev) => !prev)}
              className="w-full gap-2 font-medium hover:bg-background"
            >
              <Plus className="w-4 h-4" />
              {showEditProducts ? "Close Products" : "Edit Products"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── STATUS CHANGE CONFIRMATION ── */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Confirm Status Change to "Won"
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 pt-2">
              <p>
                Changing the status from <strong>Pending</strong> to <strong>Won</strong> will:
              </p>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>Create an inventory order immediately</li>
                <li>Reserve stock for all products in this distribution</li>
                <li>Send the order to the warehouse for fulfillment</li>
              </ul>
              <p className="text-sm font-medium pt-2">Are you sure you want to proceed?</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelStatusChange}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmStatusChange}>
              Yes, Mark as Won
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── DELETE CONFIRMATION ── */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-500" />
              Confirm Delete Distribution
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3 pt-2">
              <p>
                Are you sure you want to delete this distribution for{" "}
                <strong>{dist.customer_name}</strong>?
              </p>
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <p className="text-sm text-red-800 font-medium">⚠️ This action will:</p>
                <ul className="list-disc list-inside space-y-1 text-sm text-red-700 mt-2">
                  <li>Delete the distribution permanently</li>
                  <li>Remove all associated inventory orders</li>
                  <li>Revert any reserved/issued inventory back to stock</li>
                </ul>
              </div>
              <p className="text-sm font-medium text-red-600">This action cannot be undone!</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelDelete}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Yes, Delete Distribution
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}