import React, { useState, useEffect, lazy, Suspense } from "react";
import { Badge } from "@/components/ui/shadcn_components/badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import { Input } from "@/components/ui/shadcn_components/input";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Label } from "@/components/ui/shadcn_components/label";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  TableRow,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import { ChevronDown, ChevronRight, Calendar, DollarSign, FileText, Package, Pencil, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Lazy load the heavy EditDistributionProducts component
const EditDistributionProducts = lazy(() => import("./EditDistributionCard"));

const accountingStatusMap = {
  pending: {
    label: "Accounting Pending",
    variant: "secondary",
  },
  invoice_written: {
    label: "Invoice Written",
    variant: "outline",
  },
  customer_signed: {
    label: "Customer Signed",
    variant: "default",
  },
};

const DistributionRow = React.memo(({ dist, onRefresh, onDelete }) => {
  const [expanded, setExpanded] = useState(false);
  
  // Only initialize state when expanded
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [newAttachment, setNewAttachment] = useState(null);
  const [editForm, setEditForm] = useState({
    description: "",
    total_amount: 0,
    status: "",
  });
  
  const [showEditProducts, setShowEditProducts] = useState(false);
  const [products, setProducts] = useState([]);
  
  const [accountingStatus, setAccountingStatus] = useState("");
  const [savingAccounting, setSavingAccounting] = useState(false);

  // Initialize state only when expanded
  useEffect(() => {
    if (expanded) {
      setEditForm({
        description: dist.description || "",
        total_amount: dist.total_amount || 0,
        status: dist.status,
      });
      setProducts(dist.products || []);
      setAccountingStatus(dist.accounting_status || "pending");
    }
  }, [expanded, dist]);

  const getStatusVariant = (status) => {
    switch (status) {
      case "pending":
        return "secondary";
      case "won":
        return "default";
      case "delivered":
        return "outline";
      case "cancelled":
        return "destructive";
      default:
        return "secondary";
    }
  };

  const startEditing = () => {
    setEditForm({
      description: dist.description || "",
      total_amount: dist.total_amount || 0,
      status: dist.status,
    });
    setIsEditing(true);
    setExpanded(true);
  };

  const cancelEditing = () => {
    setEditForm({
      description: dist.description || "",
      total_amount: dist.total_amount || 0,
      status: dist.status,
    });
    setNewAttachment(null);
    setIsEditing(false);
  };

  const saveEditing = async () => {
    if (savingEdit) return;
    setSavingEdit(true);

    try {
      const res = await fetch(`${BASE_URL}/edit_distributions.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit",
          id: dist.id,
          customer_id: dist.customer_id,
          status: editForm.status,
          description: editForm.description,
          total_amount: parseFloat(editForm.total_amount),
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      if (newAttachment) {
        const fd = new FormData();
        fd.append("distribution_id", dist.id);
        fd.append("file", newAttachment);

        const up = await fetch(
          `${BASE_URL}/upload_distribution_attachment.php`,
          { method: "POST", body: fd }
        );
        const upData = await up.json();
        if (!upData.success) throw new Error(upData.message);
      }

      toast.success("Distribution updated");
      onRefresh();
      setIsEditing(false);
    } catch (err) {
      toast.error(err.message || "Failed to save changes");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    try {
      const res = await fetch(`${BASE_URL}/edit_distributions.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit",
          id: dist.id,
          customer_id: dist.customer_id,
          order_date: dist.order_date,
          status: newStatus,
          description: dist.description,
          total_amount: dist.total_amount,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        toast.error(data.message || "Failed to update status");
        return;
      }

      toast.success("Status updated");
      onRefresh();
    } catch (err) {
      console.error(err);
      toast.error("Error updating status");
    }
  };

  const handleAccountingStatusChange = async (newStatus) => {
    if (savingAccounting || newStatus === accountingStatus) return;

    setSavingAccounting(true);
    setAccountingStatus(newStatus);

    try {
      const fd = new FormData();
      fd.append("distribution_id", dist.id);
      fd.append("accounting_status", newStatus);

      const res = await fetch(
        `${BASE_URL}/update_distribution_accounting.php`,
        { method: "POST", body: fd }
      );
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      toast.success("Accounting status updated");
      onRefresh();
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
    onRefresh();
  };

  return (
    <>
      {/* Main Row */}
      <TableRow className="hover:bg-muted/50">
        {/* Expand Button */}
        <TableCell className="w-10">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="h-6 w-6 p-0"
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
        </TableCell>
        
        {/* Customer Name */}
        <TableCell className="font-medium">{dist.customer_name || "—"}</TableCell>
        
        {/* Order Date */}
        <TableCell>{dist.order_date}</TableCell>
        
        {/* Total Amount */}
        <TableCell className="text-right font-medium">
          ${Number(dist.total_amount || 0).toFixed(2)}
        </TableCell>
        
        {/* Status */}
        <TableCell>
          <Badge variant={getStatusVariant(dist.status)}>
            {dist.status}
          </Badge>
        </TableCell>
        
        {/* Actions */}
        <TableCell>
          <div className="flex items-center gap-1">
            {!isEditing && (
              <Button
                variant="ghost"
                size="sm"
                onClick={startEditing}
                className="h-7 w-7 p-0"
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDelete(dist.id)}
              className="h-7 w-7 p-0 text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </TableCell>
      </TableRow>

      {/* Expanded Section */}
      {expanded && (
        <TableRow>
          <TableCell colSpan={6} className="bg-muted/30 p-6">
            <div className="space-y-6">
              {/* Order Date & Total Amount */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-amber-600" />
                  <div>
                    <p className="text-xs text-muted-foreground">Order Date</p>
                    <p className="text-sm font-medium">{dist.order_date}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  <div>
                    <p className="text-xs text-muted-foreground">Total Amount</p>
                    {isEditing ? (
                      <Input
                        type="number"
                        step="0.01"
                        value={editForm.total_amount}
                        onChange={(e) =>
                          setEditForm((p) => ({
                            ...p,
                            total_amount: e.target.value,
                          }))
                        }
                        className="h-8 w-32 mt-1"
                      />
                    ) : (
                      <p className="text-sm font-medium">
                        ${Number(dist.total_amount || 0).toFixed(2)}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Status Badges */}
              <div className="flex items-center gap-2">
                <Select
                  value={accountingStatus}
                  onValueChange={handleAccountingStatusChange}
                  disabled={savingAccounting}
                >
                  <SelectTrigger className="w-auto h-auto p-0 border-0 hover:bg-transparent">
                    <Badge
                      variant={accountingStatusMap[accountingStatus]?.variant || "secondary"}
                      className="font-medium cursor-pointer"
                    >
                      {accountingStatusMap[accountingStatus]?.label || "Accounting Pending"}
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
                  onValueChange={(v) =>
                    isEditing
                      ? setEditForm((p) => ({ ...p, status: v }))
                      : handleStatusChange(v)
                  }
                >
                  <SelectTrigger className="w-auto h-auto p-0 border-0 hover:bg-transparent">
                    <Badge
                      variant={getStatusVariant(isEditing ? editForm.status : dist.status)}
                      className="font-medium cursor-pointer"
                    >
                      {isEditing ? editForm.status : dist.status}
                    </Badge>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Edit Mode */}
              {isEditing && (
                <div className="space-y-4 pb-4 border-b">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Description</Label>
                    <Textarea
                      value={editForm.description}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, description: e.target.value }))
                      }
                      className="mt-1.5 min-h-[80px]"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Attachment</Label>
                    {newAttachment && (
                      <p className="text-xs text-muted-foreground">
                        Selected: {newAttachment.name}
                      </p>
                    )}
                    <Input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      onChange={(e) =>
                        setNewAttachment(e.target.files?.[0] || null)
                      }
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button 
                      onClick={saveEditing} 
                      disabled={savingEdit}
                      size="sm"
                    >
                      {savingEdit ? "Saving..." : "Save"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={cancelEditing}
                      disabled={savingEdit}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* View Mode - Description & Attachment */}
              {!isEditing && (
                <div className="space-y-3">
                  {dist.description && (
                    <div className="flex items-start gap-2.5">
                      <FileText className="w-4 h-4 text-purple-600 mt-0.5" />
                      <div>
                        <p className="text-xs text-muted-foreground">Description</p>
                        <p className="text-sm font-medium">{dist.description}</p>
                      </div>
                    </div>
                  )}

                  {dist.attachment_path && (
                    <div className="flex items-center gap-2.5">
                      <Package className="w-4 h-4 text-blue-600" />
                      <div>
                        <p className="text-xs text-muted-foreground">Attachment</p>
                        <a
                          href={dist.attachment_path}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-primary hover:underline"
                        >
                          View Attachment
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Products Section */}
              <div className="space-y-3 pt-3 border-t">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Package className="w-4 h-4" />
                    Products ({products.length})
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowEditProducts((prev) => !prev)}
                    className="gap-1 h-8"
                  >
                    <Plus className="w-4 h-4" />
                    {showEditProducts ? "Close" : "Edit Products"}
                  </Button>
                </div>

                {/* Product List */}
                {showEditProducts ? (
                  <Suspense fallback={<div className="text-center py-4 text-sm text-muted-foreground">Loading...</div>}>
                    <EditDistributionProducts
                      dist={{ ...dist, products }}
                      onClose={() => setShowEditProducts(false)}
                      onUpdate={handleUpdateProducts}
                    />
                  </Suspense>
                ) : products.length > 0 ? (
                  <div className="space-y-2">
                    {products.map((p, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between border rounded-lg p-3 bg-background hover:shadow-sm transition-shadow"
                      >
                        <span className="text-sm font-medium">{p.product_name}</span>
                        <Badge variant="outline">Qty: {p.quantity}</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-sm text-muted-foreground">No products</p>
                  </div>
                )}
              </div>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
});

DistributionRow.displayName = 'DistributionRow';

export default DistributionRow;