import React, { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "../shadcn_components/table";
import { Badge } from "../shadcn_components/badge";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import {
  RefreshCcw,
  AlertTriangle,
  Package,
  User,
  Calendar,
  CheckCircle,
  X,
  Printer,
  ArrowLeft,
  Briefcase,
  Pencil,
  Plus,
  Trash2,
  Scissors,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../shadcn_components/dialog";
import AddProcurement from "./AddProcurement";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

async function jget(url) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    credentials: "include",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }
  return data;
}

async function jpost(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }
  return data;
}

function StatusBadge({ status }) {
  const s = String(status || "").toLowerCase();
  const variant = s === "delivered" ? "secondary" : s === "pending" ? "outline" : "secondary";
  const className = 
    s === "delivered"
      ? "bg-green-100 text-green-800"
      : s === "pending"
      ? "bg-amber-100 text-amber-800 border-amber-200"
      : "";

  return (
    <Badge variant={variant} className={className}>
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </Badge>
  );
}

/* ============================================
   CABLE PIECE BREAKDOWN COMPONENT
   ============================================ */
function CablePieceBreakdown({ productId, totalDelivered, pieces, onChange, disabled }) {
  const addPiece = () => {
    onChange([...pieces, { length: 0 }]);
  };

  const removePiece = (index) => {
    onChange(pieces.filter((_, i) => i !== index));
  };

  const updatePiece = (index, length) => {
    const updated = [...pieces];
    updated[index] = { length: parseFloat(length) || 0 };
    onChange(updated);
  };

  const totalPieces = pieces.reduce((sum, p) => sum + (parseFloat(p.length) || 0), 0);
  const isValid = Math.abs(totalPieces - totalDelivered) < 0.01;

  return (
    <div className="space-y-2 p-3 border rounded-lg bg-muted/30">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Scissors className="w-4 h-4 text-blue-600" />
          <span>Cable Pieces Breakdown</span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={addPiece}
          disabled={disabled}
          className="h-7 gap-1"
        >
          <Plus className="w-3 h-3" />
          Add Piece
        </Button>
      </div>

      {pieces.length === 0 && (
        <p className="text-xs text-muted-foreground italic">
          Click "Add Piece" to specify cable lengths
        </p>
      )}

      <div className="space-y-1.5">
        {pieces.map((piece, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground w-16">
              Piece {idx + 1}:
            </span>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={piece.length || ""}
              onChange={(e) => updatePiece(idx, e.target.value)}
              disabled={disabled}
              placeholder="Length (m)"
              className="h-8 text-sm"
            />
            <span className="text-xs text-muted-foreground">m</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => removePiece(idx)}
              disabled={disabled}
              className="h-7 w-7 p-0 text-red-600 hover:text-red-700 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        ))}
      </div>

      {pieces.length > 0 && (
        <div className="pt-2 border-t space-y-1">
          <div className="flex justify-between text-sm">
            <span className="font-medium">Total Length:</span>
            <span className={`font-semibold ${isValid ? 'text-green-600' : 'text-red-600'}`}>
              {totalPieces.toFixed(2)}m
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Required:</span>
            <span className="font-medium">{totalDelivered.toFixed(2)}m</span>
          </div>
          {!isValid && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3" />
              Pieces must sum to {totalDelivered}m
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default function ProcurementDetailsPage() {
  const { procurementId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = location.state?.backTo || "/inventory?tab=procurement";

  const { isAdmin } = useAuth();

  const [loading, setLoading] = useState(false);
  const [procurement, setProcurement] = useState(null);
  const [error, setError] = useState("");

  const [deliveredMap, setDeliveredMap] = useState({});
  const [cablePiecesMap, setCablePiecesMap] = useState({}); // { product_id: [{length: 50}, {length: 50}] }
  
  // 🔑 NEW: Reverse delivery state
  const [reverseMode, setReverseMode] = useState(false);
  const [returnMap, setReturnMap] = useState({});
  const [confirmReverseOpen, setConfirmReverseOpen] = useState(false);
  const [reversing, setReversing] = useState(false);
  
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [receiving, setReceiving] = useState(false);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);

  const fetchProcurement = async () => {
    if (!procurementId) return;
    setLoading(true);
    setError("");

    try {
      const data = await jget(
        `${BASE_URL}/get_procurement.php?id=${encodeURIComponent(
          procurementId
        )}`
      );

      const items = Array.isArray(data.items) ? data.items : [];
      setProcurement({ ...data.procurement, items });

      const init = {};
      const cableInit = {};
      const returnInit = {};
      items.forEach((it) => {
        init[it.product_id] = it.remaining_qty;
        returnInit[it.product_id] = 0;
        
        // Initialize cable pieces map - detect CableCuts brand
        const isCable = it.brand?.toLowerCase() === 'cablecuts';
        if (isCable) {
          cableInit[it.product_id] = [];
        }
      });
      setDeliveredMap(init);
      setCablePiecesMap(cableInit);
      setReturnMap(returnInit);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const markDelivered = async () => {
    if (!procurementId || !procurement?.items?.length) return;

    const itemsPayload = procurement.items.map((it) => {
      const isCable = it.brand?.toLowerCase() === 'cablecuts';
      const deliveredQty = Number(deliveredMap[it.product_id] ?? 0);
      
      const payload = {
        product_id: it.product_id,
        delivered_qty: deliveredQty,
      };

      // Add cable pieces if it's a cable product
      if (isCable && deliveredQty > 0) {
        const pieces = cablePiecesMap[it.product_id] || [];
        payload.cable_pieces = pieces;
      }

      return payload;
    });

    // Validation
    for (const it of itemsPayload) {
      const item = procurement.items.find(x => x.product_id === it.product_id);
      const isCable = item?.brand?.toLowerCase() === 'cablecuts';

      if (Number.isNaN(it.delivered_qty) || it.delivered_qty < 0) {
        toast.error("Delivered quantity must be 0 or greater.");
        return;
      }

      // Cable-specific validation
      if (isCable && it.delivered_qty > 0) {
        const pieces = it.cable_pieces || [];
        
        if (pieces.length === 0) {
          toast.error(`Cable product "${item.product_name || item.name}" requires piece breakdown`);
          return;
        }

        const totalPieces = pieces.reduce((sum, p) => sum + (parseFloat(p.length) || 0), 0);
        if (Math.abs(totalPieces - it.delivered_qty) > 0.01) {
          toast.error(
            `Cable pieces for "${item.product_name || item.name}" must sum to ${it.delivered_qty}m`
          );
          return;
        }
      }
    }

    const hasAnyDelivery = itemsPayload.some(
      (it) => it.delivered_qty > 0
    );

    if (!hasAnyDelivery) {
      toast.error("Please enter at least one delivered quantity.");
      return;
    }

    setReceiving(true);
    try {
      await jpost(`${BASE_URL}/deliver_procurement.php`, {
        procurement_id: procurementId,
        items: itemsPayload,
      });
      toast.success("Items received successfully!");
      await fetchProcurement();
    } catch (e) {
      toast.error("Failed to receive items: " + e.message);
    } finally {
      setReceiving(false);
    }
  };

  const finishProcurement = async () => {
  if (!procurementId) return;

  setFinishing(true);
  try {
    await jpost(`${BASE_URL}/finish_procurement.php`, {
      procurement_id: procurementId,
    });
    toast.success("Procurement finished successfully!");
    setConfirmFinishOpen(false);
    await fetchProcurement();
  } catch (e) {
    toast.error("Failed to finish procurement: " + e.message);
  } finally {
    setFinishing(false);
  }
};


  // 🔑 NEW: Reverse delivery function
  const reverseDelivery = async () => {
    if (!procurementId || !procurement?.items?.length) return;

    const itemsPayload = procurement.items
      .map((it) => ({
        product_id: it.product_id,
        return_qty: Number(returnMap[it.product_id] ?? 0),
      }))
      .filter((it) => it.return_qty > 0);

    if (itemsPayload.length === 0) {
      toast.error("Please specify at least one item to return.");
      return;
    }

    setReversing(true);
    try {
      await jpost(`${BASE_URL}/reverse_delivery.php`, {
        procurement_id: procurementId,
        items: itemsPayload,
      });
      toast.success("Items returned successfully!");
      setReverseMode(false);
      setConfirmReverseOpen(false);
      setReturnMap({});
      await fetchProcurement();
    } catch (e) {
      toast.error("Failed to return items: " + e.message);
    } finally {
      setReversing(false);
    }
  };

  const cancelProcurement = async () => {
    if (!procurementId) return;

    setCancelling(true);
    try {
      await jpost(`${BASE_URL}/cancel_procurement.php`, {
        procurement_id: procurementId,
      });
      toast.success("Procurement cancelled successfully!");
      setConfirmCancelOpen(false);
      await fetchProcurement();
    } catch (e) {
      toast.error("Failed to cancel procurement: " + e.message);
    } finally {
      setCancelling(false);
    }
  };

  useEffect(() => {
    fetchProcurement();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [procurementId]);

  const items = procurement?.items || [];
  const isPending = procurement?.status === "pending";
  const hasReceivedItems = items.some((it) => it.received_qty > 0);
  const hasRemaining = items.some((it) => Number(it.remaining_qty) > 0);
  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <style>{`
/* ============================================
   SCREEN VERSION STYLES
   ============================================ */
@media screen {
  .no-print-display {
    display: none !important;
  }
}

/* ============================================
   PRINT VERSION STYLES
   ============================================ */
@media print {
  @page {
    size: A4 portrait;
    margin: 15mm 10mm;
  }

  body {
    font-size: 14pt;
    line-height: 1.15;
    color: #000;
  }

  body * {
    visibility: hidden;
  }

  .print-container,
  .print-container * {
    visibility: visible;
  }

  .print-container {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: white;
  }

  .no-print {
    display: none !important;
  }

  .no-print-display {
    display: flex !important;
    visibility: visible !important;
  }

  /* ---------- HEADER ---------- */
  .print-header {
    margin-bottom: 28px;
    padding-top: 6mm;
    padding-bottom: 18px;
    border-bottom: 2px solid #000;
    page-break-inside: avoid;
  }

  .print-header-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 18px;
  }

  .print-logo {
    height: 5.5rem;
    object-fit: contain;
  }

  .print-meta-block {
    font-size: 11pt;
    line-height: 1.25;
  }

  .print-title-section {
    margin-bottom: 28px;
  }

  .print-title {
    font-size: 26pt;
    font-weight: 700;
    line-height: 1.1;
  }

  .print-status {
    padding: 2px 8px;
    border: 2px solid #000;
    font-size: 9pt;
    margin-left: 8px;
  }

  .print-meta-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 12px;
    margin-top: 10px;
  }

  .print-meta-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .print-meta-label {
    font-weight: 700;
    font-size: 9pt;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    color: #555;
    margin: 0;
  }

  .print-meta-value {
    font-size: 12pt;
    font-weight: 600;
    color: #000;
    line-height: 1.2;
  }

  /* ---------- TABLE ---------- */
  .print-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 8px;
    margin-bottom: 28px;
  }

  .print-table thead {
    display: table-header-group;
  }

  .print-table tr {
    page-break-inside: avoid;
  }

  .print-table th,
  .print-table td {
    border: 1px solid #000;
    padding: 3px 4px !important;
    font-size: 9pt;
    line-height: 1.15 !important;
    vertical-align: middle;
  }

  .print-table th {
    background: #f3f4f6;
    font-size: 10pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .print-table .row-number {
    width: 36px;
    text-align: center;
    font-weight: 700;
    padding: 2px !important;
  }

  .print-table .acc-code-cell {
    width: 60px;
    text-align: center;
    font-weight: 600;
    font-size: 9pt;
    color: #555;
  }

  .print-table .quantity-cell {
    width: 65px;
    text-align: center;
    font-weight: 600;
    padding: 2px 3px !important;
    line-height: 1.1 !important;
    font-variant-numeric: tabular-nums;
  }

  .print-table .product-cell {
    font-weight: 600;
  }

  .print-table .project-cell {
    font-size: 9pt;
    color: #333;
  }

.print-table .notes-cell {
  font-size: 10pt;
  color: #000;  /* Changed from #555 to #000 for better print visibility */
}

  /* ---------- FOOTER ---------- */
  .print-footer {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    gap:20px;
    border-top: 2px solid #000;
    padding-top: 8px;
    font-size: 11pt;
    margin-top: auto;
    page-break-inside: avoid;
  }

  .print-footer-left,
  .print-footer-right {
    font-weight: 600;
    padding: 0 16px;
  }

  .print-footer-center {
    text-align: center;
    font-weight: 500;
    padding: 0 16px;
  }

  * {
    box-shadow: none !important;
    border-radius: 0 !important;
  }
}
      `}</style>

      {/* ============================================
          SCREEN VERSION
          ============================================ */}
      <div className="max-w-7xl mx-auto mt-6 bg-background border rounded-lg shadow-sm">
        <div className="mb-2 space-y-2 shrink-0 p-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-2xl font-semibold">
              <Button
                variant="ghost"
                size="icon"
                className="no-print -ml-2"
                onClick={() => navigate(-1)}
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>

              Procurement #{procurement?.id ?? procurementId}
              {procurement?.status && (
                <span>
                  <StatusBadge status={procurement.status} />
                </span>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => setEditOpen(true)}
                variant="outline"
                size="sm"
                disabled={!isPending}
                className="no-print gap-2"
              >
                <Pencil className="h-4 w-4" />
                Edit
              </Button>

              <Button
                onClick={handlePrint}
                variant="outline"
                size="sm"
                className="no-print gap-2"
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
            </div>
          </div>

          {/* Info Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-4">
            <div className="border rounded-lg p-3 bg-muted/50">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <User className="w-4 h-4" />
                <span className="text-xs font-medium uppercase">Created By</span>
              </div>
              <div className="text-sm font-medium">
                {procurement?.username || procurement?.user_id || "—"}
              </div>
            </div>

            <div className="border rounded-lg p-3 bg-muted/50">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Package className="w-4 h-4" />
                <span className="text-xs font-medium uppercase">Supplier</span>
              </div>
              <div className="text-sm font-medium">
                {procurement?.supplier_name || (
                  <span className="italic text-muted-foreground">—</span>
                )}
              </div>
            </div>
            {procurement?.project_name && (
              <div className="border rounded-lg p-3 bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Briefcase className="w-4 h-4" />
                  <span className="text-xs font-medium uppercase">Default Project</span>
                </div>
                <div className="text-sm font-medium">
                  {procurement.project_name}
                </div>
              </div>
            )}
            <div className="border rounded-lg p-3 bg-muted/50">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Calendar className="w-4 h-4" />
                <span className="text-xs font-medium uppercase">Created On</span>
              </div>
              <div className="text-sm font-medium">
                {procurement?.created_at?.slice(0, 10) || "—"}
              </div>
            </div>

            <div className="border rounded-lg p-3 bg-muted/50">
              <div className="flex items-center gap-2 text-muted-foreground mb-1">
                <Calendar className="w-4 h-4" />
                <span className="text-xs font-medium uppercase">Expected Delivery</span>
              </div>
              <div className="text-sm font-medium">
                {procurement?.expected_date || "—"}
              </div>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="border border-destructive/50 rounded-lg p-3 bg-destructive/10 no-print mt-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-4 h-4 text-destructive mt-0.5" />
                <p className="text-sm font-medium text-destructive">{error}</p>
              </div>
            </div>
          )}
        </div>

        {/* Items Table */}
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Package className="w-4 h-4" />
              <span className="text-sm font-medium">Items ({items.length})</span>
            </div>
            
            {/* 🔑 NEW: Reverse Mode Toggle */}
            {hasReceivedItems && !reverseMode && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReverseMode(true)}
                className="gap-2 text-orange-600 hover:text-orange-700 hover:bg-orange-50 border-orange-200"
              >
                <Undo2 className="w-4 h-4" />
                Return Items
              </Button>
            )}

            {reverseMode && (
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setReverseMode(false);
                    setReturnMap({});
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => setConfirmReverseOpen(true)}
                  className="gap-2 bg-orange-600 hover:bg-orange-700"
                >
                  <Undo2 className="w-4 h-4" />
                  Confirm Return
                </Button>
              </div>
            )}
          </div>

          <div className="border rounded-lg overflow-hidden">
            <div className="overflow-x-auto max-h-[60vh] md:max-h-[70vh]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">#</TableHead>
                    <TableHead className="min-w-[200px]">Product</TableHead>
                    <TableHead className="w-[100px]">Acc Code</TableHead>
                    <TableHead className="min-w-[160px]">Project</TableHead>
                    <TableHead className="min-w-[240px]">Notes</TableHead>
                    <TableHead className="text-right w-[110px]">Ordered</TableHead>
                    <TableHead className="text-right w-[110px]">Received</TableHead>
                    <TableHead className="text-right w-[110px]">Remaining</TableHead>
                    {!reverseMode && (
                      <TableHead className="text-right w-[300px] no-print">Deliver Now</TableHead>
                    )}
                    {reverseMode && (
                      <TableHead className="text-right w-[200px] no-print">Return Qty</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-12">
                        <div className="flex flex-col items-center gap-3">
                          <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                          <span className="text-sm text-muted-foreground">
                            Loading items...
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}

                  {!loading && items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-12">
                        <div className="flex flex-col items-center gap-3">
                          <Package className="w-10 h-10 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium">No items found</p>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}

                  {!loading &&
                    items.map((item, idx) => {
                      const isCable = item.brand?.toLowerCase() === 'cablecuts';
                      const deliveredQty = Number(deliveredMap[item.product_id] ?? 0);
                      const returnQty = Number(returnMap[item.product_id] ?? 0);
                      
                      return (
                        <TableRow key={item.id || idx} className="hover:bg-muted/50">
                          <TableCell className="font-medium">{idx + 1}</TableCell>
                          <TableCell className="font-medium whitespace-normal break-words">
                            <div className="flex items-center gap-2">
                              {isCable && <Scissors className="w-4 h-4 text-blue-600" />}
                              {item.product_name || item.name}
                            </div>
                          </TableCell>
                          
                          {/* 🔑 NEW: ACC CODE COLUMN */}
                          <TableCell className="text-center text-sm font-mono text-muted-foreground">
                            {item.Acc_Code || '—'}
                          </TableCell>
                          
                          {/* PROJECT COLUMN */}
                          <TableCell className="whitespace-normal text-sm">
                            {item.project_name ? (
                              <div className="flex items-center gap-1.5">
                                <Briefcase className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                <span className="font-medium">{item.project_name}</span>
                              </div>
                            ) : (
                              <span className="italic text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          
                          {/* NOTES */}
                          <TableCell className="whitespace-normal text-sm text-muted-foreground">
                            {item.notes ? (
                              item.notes
                            ) : (
                              <span className="italic text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums">
                            {item.ordered_qty}
                          </TableCell>

                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {item.received_qty}
                          </TableCell>

                          <TableCell className="text-right font-semibold tabular-nums">
                            {item.remaining_qty}
                          </TableCell>

                          {/* DELIVER MODE */}
                          {!reverseMode && (
                            <TableCell className="no-print">
                              <div className="space-y-2">
                                <Input
                                  type="number"
                                  step={isCable ? "0.01" : "1"}
                                  min={0}
                                  max={item.remaining_qty}
                                  disabled={!isPending || item.remaining_qty <= 0 || cancelling}
                                  value={deliveredMap[item.product_id] ?? 0}
                                  onChange={(e) =>
                                    setDeliveredMap((m) => ({
                                      ...m,
                                      [item.product_id]: Number(e.target.value),
                                    }))
                                  }
                                  className="w-28 ml-auto"
                                  placeholder={isCable ? "Meters" : "Qty"}
                                />
                                
                                {/* Cable Piece Breakdown */}
                                {isCable && deliveredQty > 0 && (
                                  <CablePieceBreakdown
                                    productId={item.product_id}
                                    totalDelivered={deliveredQty}
                                    pieces={cablePiecesMap[item.product_id] || []}
                                    onChange={(pieces) =>
                                      setCablePiecesMap((m) => ({
                                        ...m,
                                        [item.product_id]: pieces,
                                      }))
                                    }
                                    disabled={!isPending || cancelling}
                                  />
                                )}
                              </div>
                            </TableCell>
                          )}

                          {/* 🔑 NEW: REVERSE MODE */}
                          {reverseMode && (
                            <TableCell className="no-print">
                              <Input
                                type="number"
                                step={isCable ? "0.01" : "1"}
                                min={0}
                                max={item.received_qty}
                                disabled={item.received_qty <= 0 || reversing}
                                value={returnMap[item.product_id] ?? 0}
                                onChange={(e) =>
                                  setReturnMap((m) => ({
                                    ...m,
                                    [item.product_id]: Number(e.target.value),
                                  }))
                                }
                                className="w-28 ml-auto"
                                placeholder={isCable ? "Meters" : "Qty"}
                              />
                            </TableCell>
                          )}
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </div>
          </div>

          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogContent className="sm:max-w-3xl">
              <DialogHeader>
                <DialogTitle>Edit procurement #{procurement?.id ?? procurementId}</DialogTitle>
              </DialogHeader>

              <div className="pt-2">
                <AddProcurement
                  mode="edit"
                  procurementId={procurementId}
                  initialData={procurement}
                  hideHeader
                  onUpdated={async () => {
                    setEditOpen(false);
                    await fetchProcurement();
                  }}
                />
              </div>
            </DialogContent>
          </Dialog>

          {isPending && !reverseMode && (
<div className="flex flex-col sm:flex-row justify-between gap-3 mt-4 no-print">
  <Button
    variant="outline"
    className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 gap-2"
    onClick={() => setConfirmCancelOpen(true)}
    disabled={cancelling || receiving || finishing}
  >
    <X className="w-4 h-4" />
    Cancel Procurement
  </Button>

  <div className="flex gap-2 justify-end">
    {hasRemaining && (
      <Button
        variant="outline"
        onClick={() => setConfirmFinishOpen(true)}
        disabled={cancelling || receiving || finishing}
        className="gap-2 border-green-200 text-green-700 hover:bg-green-50"
      >
        <CheckCircle className="w-4 h-4" />
        Finish Procurement
      </Button>
    )}

    <Button
      onClick={markDelivered}
      disabled={cancelling || receiving || finishing}
      className="gap-2"
    >
      {receiving ? (
        <RefreshCcw className="w-4 h-4 animate-spin" />
      ) : (
        <CheckCircle className="w-4 h-4" />
      )}
      {receiving ? "Receiving..." : "Receive Items"}
    </Button>
  </div>
</div>

          )}
        </div>
      </div>

      {/* ============================================
          PRINT VERSION
          ============================================ */}
      <div className="print-container no-print-display">
        <div className="print-header">
          {/* Top Section: Logo & Meta */}
          <div className="print-header-top">
            {/* Logo */}
            <img
              src="/images/logo.png"
              alt="Green Essence Logo"
              className="print-logo"
            />

            {/* Meta block */}
            <div className="print-meta-block">
              <div><strong>Code:</strong> GE_WH_F02</div>
              <div><strong>Issue date:</strong> {new Date().toLocaleDateString()}</div>
              <div><strong>Edition:</strong> 1.0</div>
              <div><strong>Last review date:</strong> 00/00/000</div>
            </div>
          </div>

          {/* Title Section */}
          <div className="print-title-section">
            <div className="print-title">
              Purchase Order #{procurement?.id ?? procurementId}
            </div>
          </div>
          
          {/* Procurement Info Grid */}
          <div className="print-meta-grid">
            {procurement?.username && (
              <div className="print-meta-item">
                <span className="print-meta-label">Created By</span>
                <span className="print-meta-value">{procurement.username}</span>
              </div>
            )}
            
            {procurement?.supplier_name && (
              <div className="print-meta-item">
                <span className="print-meta-label">Supplier</span>
                <span className="print-meta-value">{procurement.supplier_name}</span>
              </div>
            )}
            {procurement?.project_name && (
              <div className="print-meta-item">
                <span className="print-meta-label">Default Project</span>
                <span className="print-meta-value">
                  {procurement.project_name}
                </span>
              </div>
            )}
            {procurement?.created_at && (
              <div className="print-meta-item">
                <span className="print-meta-label">Created On</span>
                <span className="print-meta-value">{procurement.created_at.slice(0, 10)}</span>
              </div>
            )}

            {procurement?.expected_date && (
              <div className="print-meta-item">
                <span className="print-meta-label">Expected Delivery</span>
                <span className="print-meta-value">{procurement.expected_date}</span>
              </div>
            )}
          </div>
        </div>

        <table className="print-table">
          <thead>
            <tr>
              <th className="row-number">#</th>
              <th>Product</th>
              <th className="acc-code-cell">Acc Code</th>
              <th>Project</th>
              <th>Notes</th>
              <th className="quantity-cell">Ordered</th>
              <th className="quantity-cell">Delivered</th>
            </tr>
          </thead>
          <tbody>
            {items && items.length > 0 && items.map((item, idx) => (
              <tr key={item.id || idx}>
                <td className="row-number">{idx + 1}</td>
                <td className="product-cell">
                  {item.product_name || item.name}
                </td>
                <td className="acc-code-cell">
                  {item.Acc_Code || '—'}
                </td>
                <td className="project-cell">
                  {item.project_name || '—'}
                </td>
                <td className="notes-cell">
                  {item.notes || '—'}
                </td>
                <td className="quantity-cell">{item.ordered_qty}</td>
                <td className="quantity-cell">
                  {item.received_qty}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Footer */}
        <div className="print-footer">
          <div className="print-footer-left">
            <strong>Issued By:</strong> Warehouse Dept.
          </div>
          <div className="print-footer-center">
            Mar Elias, Zahleh, T/F +961 8 821 387
            <div>www.GreenEssenceLebanon.com</div>
          </div>
          <div className="print-footer-right">
            <strong>Approved by:</strong> GM
          </div>
        </div>
      </div>

      {/* 🔑 NEW: Reverse Delivery Confirmation Dialog */}
      <Dialog open={confirmReverseOpen} onOpenChange={setConfirmReverseOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Return items to supplier?</DialogTitle>
            <DialogDescription>
              This will reverse the delivery and decrease stock quantities.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="border rounded-lg p-3 bg-muted/50">
              <p className="text-sm font-medium mb-2">Items to return:</p>
              {items
                .filter((it) => returnMap[it.product_id] > 0)
                .map((it) => (
                  <div
                    key={it.product_id}
                    className="flex justify-between text-sm py-1"
                  >
                    <span>{it.product_name || it.name}</span>
                    <span className="font-semibold">
                      {returnMap[it.product_id]}
                      {it.brand?.toLowerCase() === 'cablecuts' ? 'm' : ''}
                    </span>
                  </div>
                ))}
            </div>

            <p className="text-sm font-medium text-orange-600">
              This action will:
            </p>
            <ul className="text-sm space-y-1 text-muted-foreground ml-4 list-disc">
              <li>Decrease stock quantities</li>
              <li>Decrease provisional stock</li>
              <li>Delete cable pieces (for CableCuts)</li>
              <li>Set procurement status to pending if partially returned</li>
            </ul>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              variant="outline"
              disabled={reversing}
              onClick={() => setConfirmReverseOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="default"
              className="gap-2 bg-orange-600 hover:bg-orange-700"
              disabled={reversing}
              onClick={reverseDelivery}
            >
              {reversing && <RefreshCcw className="w-4 h-4 animate-spin" />}
              {reversing ? "Processing..." : "Confirm Return"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancellation Confirmation Dialog */}
      <Dialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel procurement?</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              This will cancel the procurement and clear expected stock.
            </p>
            <p className="text-sm font-medium">This action cannot be undone.</p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              variant="outline"
              disabled={cancelling}
              onClick={() => setConfirmCancelOpen(false)}
            >
              Keep
            </Button>
            <Button
              variant="outline"
              className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 gap-2"
              disabled={cancelling}
              onClick={cancelProcurement}
            >
              {cancelling && <RefreshCcw className="w-4 h-4 animate-spin" />}
              Yes, cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={confirmFinishOpen} onOpenChange={setConfirmFinishOpen}>
  <DialogContent className="sm:max-w-md">
    <DialogHeader>
      <DialogTitle>Finish procurement?</DialogTitle>
      <DialogDescription>
        This will close the procurement even if some items were not delivered.
        Remaining quantities will be removed from provisional stock.
      </DialogDescription>
    </DialogHeader>

    <div className="space-y-4">
      <div className="border rounded-lg p-3 bg-muted/50">
        <p className="text-sm font-medium mb-2">Items still remaining:</p>
        {items
          .filter((it) => Number(it.remaining_qty) > 0)
          .map((it) => (
            <div key={it.product_id} className="flex justify-between text-sm py-1">
              <span>{it.product_name || it.name}</span>
              <span className="font-semibold">
                {it.remaining_qty}
                {it.brand?.toLowerCase() === "cablecuts" ? "m" : ""}
              </span>
            </div>
          ))}
      </div>

      <p className="text-sm font-medium text-green-700">
        After finishing: provisional will match current stock for these items.
      </p>
    </div>

    <div className="flex justify-end gap-3 pt-4 border-t">
      <Button variant="outline" disabled={finishing} onClick={() => setConfirmFinishOpen(false)}>
        Cancel
      </Button>
      <Button
        className="gap-2 bg-green-600 hover:bg-green-700"
        disabled={finishing}
        onClick={finishProcurement}
      >
        {finishing && <RefreshCcw className="w-4 h-4 animate-spin" />}
        {finishing ? "Finishing..." : "Finish"}
      </Button>
    </div>
  </DialogContent>
</Dialog>

    </>
  );
}