import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Printer, ArrowLeft } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import IssueQtyDialog from "./IssueQtyDialog";
import RejectItemDialog from "./RejectItemDialog";
import ReturnQtyDialog from "./ReturnQtyDialog";
import { useLocation } from "react-router-dom";
import EditRequestedQtyDialog from "./EditRequestedQtyDialog";
import { triggerNotificationRefresh } from "@/utils/notificationTrigger";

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
  const txt = await res.text();
  let data = {};
  try {
    data = JSON.parse(txt);
  } catch {}
  if (!res.ok || data?.success === false) {
    throw new Error(
      data?.error || `Request failed: ${res.status} – ${txt.slice(0, 200)}`
    );
  }
  return data;
}

function StatusBadge({ status }) {
  const s = String(status || "").toLowerCase();
  const cls =
    s === "completed"
      ? "bg-emerald-100 text-emerald-800"
      : s === "pending"
      ? "bg-amber-100 text-amber-800"
      : s === "cancelled"
      ? "bg-rose-100 text-rose-800"
      : "bg-slate-100 text-slate-800";
  return <Badge className={cls}>{s.charAt(0).toUpperCase() + s.slice(1)}</Badge>;
}

function ItemStatusDot({ status }) {
  const s = String(status || "").toUpperCase();

  const color =
    s === "READY"
      ? "bg-emerald-500"
      : s === "REQUESTED"
      ? "bg-slate-300"
      : s === "REJECTED" || s === "CANCELLED"
      ? "bg-rose-500"
      : s === "ISSUED" || s === "PARTIAL"
      ? "bg-blue-500"
      : "bg-slate-300";

  const label =
    s === "READY"
      ? "Ready for pickup"
      : s === "REQUESTED"
      ? "Requested"
      : s;

  return (
    <span
      title={label}
      className={`ml-2 inline-block h-2.5 w-2.5 rounded-full ${color}`}
    />
  );
}

function CableAllocationsView({ allocations }) {
  if (!Array.isArray(allocations) || allocations.length === 0) return null;

  return (
    <div className="mt-1 rounded-md border bg-slate-50 px-2 py-1 text-xs space-y-0.5">
      <div className="font-medium text-slate-600">Cable pieces:</div>
      {allocations.map((a) => (
        <div key={a.allocation_id} className="flex justify-between">
          <span>
            Piece 
          </span>
          <span className="font-medium">
            {a.requested_m} m
          </span>
        </div>
      ))}
    </div>
  );
}

export default function OrderDetailsPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  
  const { username, userId } = useAuth();
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  const [giveTarget, setGiveTarget] = useState(null);
  const [returnTarget, setReturnTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const location = useLocation();
  const backTo = location.state?.backTo || "/inventory?tab=orders";
  const [showReadyOnly, setShowReadyOnly] = useState(false);
  const CAN_MANAGE_ORDER_ITEMS = Number(userId) === 115;
  const IS_ORDER_OWNER = order?.username === username;

  const [editTarget, setEditTarget] = useState(null);
  
  const fetchOrder = async () => {
    if (!orderId) return;
    setLoading(true);
    setError("");
    try {
      const data = await jget(
        `${BASE_URL}/get_order.php?order_id=${encodeURIComponent(orderId)}`
      );
      if (data?.order && Array.isArray(data?.items)) {
        setOrder({ ...data.order, items: data.items });
      } else {
        setOrder(data.order || data);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const lines = order?.items || [];

  const calc = useMemo(() => {
  const filtered = showReadyOnly
    ? lines.filter(l => String(l.status || "").toUpperCase() === "READY")
    : lines;

  return filtered.map((l) => {
    const requested = Number(l.quantity ?? 0);

    const given = l.is_cable
      ? (l.cable_allocations || []).reduce(
          (s, a) => s + Number(a.issued_m || 0),
          0
        )
      : Number(l.issued_qty ?? 0);

    const returned = l.is_cable
      ? (l.cable_allocations || []).reduce(
          (s, a) => s + Number(a.returned_m || 0),
          0
        )
      : Number(l.returned_qty ?? 0);

    const effectiveGiven = given - returned;

    const remaining = Math.max(
      0,
      Number((requested - effectiveGiven).toFixed(6))
    );

    return {
      ...l,
      requested,
      given,
      returned,
      effectiveGiven,
      remaining,
      isUnderIssued: effectiveGiven < requested,
      isOverIssued: effectiveGiven > requested,
    };
  });
}, [lines, showReadyOnly]);

  const refreshAfter = async () => {
    await fetchOrder();
  };

  const handlePrint = () => {
    window.print();
  };

const markItemReady = async (itemId) => {
  setLoading(true);
  try {
    await jpost(`${BASE_URL}/mark_item_ready.php`, {
      inv_order_item_id: itemId,
    });

    await refreshAfter();

    // 🔔 Force instant notifications (toast + bell)
    triggerNotificationRefresh();

  } catch (e) {
    setError(e.message);
  } finally {
    setLoading(false);
  }
};


  return (
    <>
      <style>{`
/* ============================================
   SCREEN VERSION STYLES - Enhanced UX
   ============================================ */
@media screen {
  .no-print-display {
    display: none !important;
  }

  .screen-table-container {
    border: 1px solid #e5e7eb;
    border-radius: 0.5rem;
    overflow: hidden;
    background: white;
  }

  @media (max-width: 768px) {
    .screen-table-container {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .screen-table-wrapper {
      min-width: 900px;
    }
  }

  .screen-table-header {
    position: sticky;
    top: 0;
    z-index: 20;
    background: #f8fafc;
    border-bottom: 2px solid #e2e8f0;
    display: grid;
    grid-template-columns: 60px minmax(200px, 1fr) 110px 110px 110px 110px minmax(280px, auto);
    font-size: 11px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #475569;
  }

  .screen-table-header > div {
    padding: 12px 16px;
    border-right: 1px solid #e2e8f0;
    display: flex;
    align-items: center;
  }

  .screen-table-header > div:first-child {
    justify-content: center;
  }

  .screen-table-header > div:last-child {
    border-right: none;
    justify-content: flex-end;
  }

  .screen-table-body {
    max-height: calc(100vh - 400px);
    overflow-y: auto;
  }

  .screen-item-row {
    display: grid;
    grid-template-columns: 60px minmax(200px, 1fr) 110px 110px 110px 110px minmax(280px, auto);
    border-bottom: 1px solid #f1f5f9;
    min-height: 60px;
  }

  .screen-item-row:hover {
    background-color: #f8fafc;
  }

  .screen-cell {
    padding: 16px;
    display: flex;
    align-items: center;
    border-right: 1px solid #f1f5f9;
    font-size: 14px;
  }

  .screen-cell:last-child {
    border-right: none;
  }

  .screen-cell-number {
    justify-content: center;
    font-weight: 600;
    color: #64748b;
    font-size: 13px;
  }

  .screen-cell-product {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    font-weight: 500;
    color: #0f172a;
  }

  .screen-cell-qty {
    justify-content: center;
    font-weight: 600;
    font-size: 15px;
  }

  .screen-notes-row {
    background: #f8fafc;
    border-bottom: 1px solid #e2e8f0;
    padding: 12px 16px;
    font-size: 13px;
  }

  .screen-notes-text {
    line-height: 1.5;
  }
}

/* ============================================
   PRINT VERSION STYLES - WORLD CLASS
   ============================================ */
@media print {
  @page {
    size: A4 portrait;
    margin: 15mm 10mm;
  }

  body {
    font-size: 9pt;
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

  /* ---------- HEADER ---------- */
.print-header {
  margin-bottom: 18px;
  padding-top: 6mm;
  padding-bottom: 12px;
  border-bottom: 2px solid #000;
  page-break-inside: avoid;
}

@media print {
  .print-meta-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .print-meta-label {
    font-weight: 700;
    font-size: 7pt;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    color: #555;
    margin: 0;
  }

  .print-meta-value {
    font-size: 10pt;
    font-weight: 600;
    color: #000;
    line-height: 1.2;
  }
}
@media print {
  .print-meta-grid {
    margin-top: 10px;
    gap: 12px;
  }
}
@media print {
  .print-title-section {
    margin-bottom: 10px;
  }

  .print-title {
    line-height: 1.1;
  }
}

  .print-header-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 10px;
  }

  .print-logo {
    height: 5.5rem;
    object-fit: contain;
  }

  .print-meta-block {
    font-size: 9pt;
    line-height: 1.25;
  }

  .print-title {
    font-size: 21pt;
    font-weight: 700;
  }

  .print-status {
    padding: 2px 8px;
    border: 2px solid #000;
    font-size: 9pt;
    margin-left: 8px;
  }

  .print-meta-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-top: 6px;
  }

  /* ---------- TABLE ---------- */
  .print-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 8px;
    margin-bottom: 16px;
  }

  .print-table thead {
    display: table-header-group;
  }

  .print-table tr {
    page-break-inside: avoid;
  }

  /* 🔑 KEY COMPACTION RULES */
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
    font-size: 8pt;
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

  /* ---------- NOTES ---------- */
  .print-note-row {
    background: #f9fafb !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .print-note-cell {
    padding: 4px 6px !important;
    font-size: 8pt;
    line-height: 1.25 !important;
  }

  /* ---------- FOOTER ---------- */
  .print-footer {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    border-top: 2px solid #000;
    padding-top: 8px;
    font-size: 9pt;
    margin-top: auto;
    page-break-inside: avoid;
  }

  .print-footer-left,
  .print-footer-right {
    font-weight: 600;
  }

  .print-footer-center {
    text-align: center;
    font-weight: 500;
  }

  * {
    box-shadow: none !important;
    border-radius: 0 !important;
  }
}
`}</style>

      {/* ============================================
          SCREEN VERSION - Enhanced UX
          ============================================ */}
      <div className="max-w-7xl mx-auto mt-6 bg-background border rounded-lg shadow-sm">
        
        <div className="mb-2 space-y-2 shrink-0 p-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-2xl font-semibold">
              <Button
                variant="ghost"
                size="icon"
                className="no-print -ml-2"
                onClick={() => navigate(backTo)}
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>

              Order #{order?.id ?? orderId}
              {order?.status && (
                <span>
                  <StatusBadge status={order.status} />
                </span>
              )}
            </div>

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

          <div className="mt-1 grid gap-1">
            {order?.username && (
              <div className="flex items-baseline gap-2">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  User:
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {order.username}
                </span>
              </div>
            )}

            {order?.target_name && (
              <div className="flex items-baseline gap-2">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  Target:
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {order.target_name}
                </span>
              </div>
            )}

            {order?.order_date && (
              <div className="flex items-baseline gap-2">
                <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
                  Order Date:
                </span>
                <span className="text-sm font-semibold text-foreground">
                  {order.order_date}
                </span>
              </div>
            )}
          </div>

          {error && <div className="text-red-600 text-sm no-print">{error}</div>}
        </div>

        {/* Filter Section */}
        <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 no-print">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button
                size="sm"
                variant={showReadyOnly ? "default" : "outline"}
                onClick={() => setShowReadyOnly(v => !v)}
                className="font-medium"
              >
                {showReadyOnly ? "✓ Ready Items Only" : "Show Ready Only"}
              </Button>

              {showReadyOnly && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span>Filtering {calc.length} ready item{calc.length !== 1 ? 's' : ''}</span>
                </div>
              )}
            </div>

            {!showReadyOnly && lines.length > 0 && (
              <span className="text-xs text-muted-foreground">
                Showing all {lines.length} item{lines.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Enhanced Table Container */}
        <div className="p-4">
          <div className="screen-table-container">
            <div className="screen-table-wrapper">
              {/* Sticky Header */}
              <div className="screen-table-header">
                <div>#</div>
                <div>Product</div>
                <div style={{ justifyContent: 'center' }}>Requested</div>
                <div style={{ justifyContent: 'center' }}>Given</div>
                <div style={{ justifyContent: 'center' }}>Returned</div>
                <div style={{ justifyContent: 'center' }}>Remaining</div>
                {(CAN_MANAGE_ORDER_ITEMS || IS_ORDER_OWNER) && (
                  <div>Actions</div>
                )}
              </div>

              {/* Scrollable Body */}
              <div className="screen-table-body">{calc.map((l, idx) => {
                const status = String(l.status || "").toUpperCase();
                const isCancelled = status === "CANCELLED" || status === "REJECTED";
                const remaining = Number(l.remaining || 0);
                const given = Number(l.given || 0);
                const canMarkReady = status === "REQUESTED";
                const canGive = !isCancelled; // ✅ Allow over-issuing
                const canReturn = !isCancelled && given > 0;
                const canReject = !isCancelled && given === 0;

                return (
                  <React.Fragment key={l.id ?? idx}>
                    {/* Item Row */}
                    <div className="screen-item-row">
                      <div className="screen-cell screen-cell-number">{idx + 1}</div>      
<div className="screen-cell screen-cell-product">
  <div className="screen-product-name">
    <span>{l.product_name || l.name}</span>
    <ItemStatusDot status={l.status} />
  </div>
  {l.Acc_Code && (
    <span className="text-xs text-muted-foreground font-mono">
      Acc_Code#{l.Acc_Code}
    </span>
  )}

                        {typeof l.available !== "undefined" && (
                          <span className="screen-stock-info">
                            In stock: {l.available}
                          </span>
                        )}

                        {/* 🔌 Cable allocations (non-breaking) */}
                        {l.is_cable && (
                          <CableAllocationsView allocations={l.cable_allocations} />
                        )}
                      </div>    
                      <div className="screen-cell screen-cell-qty">{l.requested}</div>
                      <div className="screen-cell screen-cell-qty">{l.given}</div>
                      <div className="screen-cell screen-cell-qty">{l.returned}</div>
                      <div className="screen-cell screen-cell-qty">{l.remaining}</div>
                      
                      {(CAN_MANAGE_ORDER_ITEMS || IS_ORDER_OWNER) && (
                        <div className="screen-cell screen-cell-actions">
                          {/* Reconcile button – ORDER OWNER ONLY */}
                          {(l.isUnderIssued || l.isOverIssued) && IS_ORDER_OWNER && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={loading}
                              onClick={() =>
                                setEditTarget({
                                  id: l.id,
                                  current: l.requested,
                                  min: l.effectiveGiven,
                                })
                              }
                            >
                              Reconcile
                            </Button>
                          )}

                          {/* Warehouse actions */}
                          {canMarkReady && CAN_MANAGE_ORDER_ITEMS && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={loading}
                              onClick={() => markItemReady(l.id)}
                            >
                              Mark Ready
                            </Button>
                          )}

                          {CAN_MANAGE_ORDER_ITEMS && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!canGive || loading}
                              onClick={() => setGiveTarget(l)} 
                            >
                              Give
                            </Button>
                          )}

                          {CAN_MANAGE_ORDER_ITEMS && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!canReturn || loading}
                              onClick={() => setReturnTarget(l)}
                            >
                              Return
                            </Button>
                          )}

                          {CAN_MANAGE_ORDER_ITEMS && (
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={!canReject || loading}
                              onClick={() => setRejectTarget({ id: l.id })}
                            >
                              Reject
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Notes Row */}
                    {l.notes && l.notes.trim() && (
                      <div className="screen-notes-row">
                        <span className="screen-notes-label">Note:</span>
                        <span className="screen-notes-text">{l.notes}</span>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}

              {calc.length === 0 && !loading && (
                <div className="screen-empty-state">
                  {showReadyOnly 
                    ? "No ready items found. Try viewing all items." 
                    : "No items in this order."}
                </div>
              )}
            </div>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================
          PRINT VERSION - UNCHANGED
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
              <div><strong>Code:</strong> GE_WH_F01</div>
              <div><strong>Issue date:</strong> {new Date().toLocaleDateString()}</div>
              <div><strong>Edition:</strong> 1.0</div>
              <div><strong>Last review date:</strong> {new Date().toLocaleDateString()}</div>
            </div>
          </div>

          {/* Title Section */}
          <div className="print-title-section">
            <div className="print-title">
              Order #{order?.id ?? orderId}
              {order?.status && (
                <span className="print-status">{String(order.status).toUpperCase()}</span>
              )}
            </div>
          </div>
          
          {/* Order Info Grid */}
          <div className="print-meta-grid">
            {order?.username && (
              <div className="print-meta-item">
                <span className="print-meta-label">User</span>
                <span className="print-meta-value">{order.username}</span>
              </div>
            )}
            
            {order?.target_name && (
              <div className="print-meta-item">
                <span className="print-meta-label">Target</span>
                <span className="print-meta-value">{order.target_name}</span>
              </div>
            )}
            
            {order?.order_date && (
              <div className="print-meta-item">
                <span className="print-meta-label">Order Date</span>
                <span className="print-meta-value">{order.order_date}</span>
              </div>
            )}
          </div>
        </div>

        <table className="print-table">
          <thead>
            <tr>
              <th className="row-number">#</th>
              <th>Product</th>
              <th className="quantity-cell">Requested</th>
              <th className="quantity-cell">Given</th>
              <th className="quantity-cell">Returned</th>
              <th className="quantity-cell">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {calc.map((l, idx) => (
              <React.Fragment key={l.id ?? idx}>
                <tr>
                  <td className="row-number">{idx + 1}</td>
<td className="product-cell">
  {l.product_name || l.name}
  {l.Acc_Code && (
    <div style={{ fontSize: '7.5pt', color: '#555', fontWeight: 400 }}>
      Acc_Code#{l.Acc_Code}
    </div>
  )}
</td>
                  <td className="quantity-cell">{l.requested}</td>
                  <td className="quantity-cell">{l.given}</td>
                  <td className="quantity-cell">{l.returned}</td>
                  <td className="quantity-cell">{l.remaining}</td>
                </tr>
                
                {l.notes && l.notes.trim() && (
                  <tr className="print-note-row">
                    <td colSpan="6" className="print-note-cell">
                      <span className="print-note-label">Note: </span>
                      <span className="print-note-text">{l.notes}</span>
                    </td>
                  </tr>
                )}
              </React.Fragment>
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

      {/* Dialogs */}
      {giveTarget && (
        <IssueQtyDialog
          open
          item={giveTarget}
          onClose={() => setGiveTarget(null)}
          onSubmit={async (qty, apiAlreadyDone = false) => {
            // Only make API call if dialog didn't already do it (normal products)
            if (!apiAlreadyDone) {
              await jpost(`${BASE_URL}/issue_item.php`, {
                inv_order_item_id: giveTarget.id,
                issue_qty: qty,
                actor: username,
              });
            }
            setGiveTarget(null);
            await refreshAfter();
          }}
        />
      )} 

{returnTarget && (
  <ReturnQtyDialog
    open
    max={returnTarget.effectiveGiven}
    item={returnTarget}
    onClose={() => setReturnTarget(null)}
    onSubmit={async (
      qty,
      _apiAlreadyDone = false,
      cable_returns = null
    ) => {
      await jpost(`${BASE_URL}/return_item.php`, {
        inv_order_item_id: returnTarget.id,
        return_qty: qty,
        cable_returns, // 🔑 REQUIRED for cables
        actor: username,
      });

      setReturnTarget(null);
      await refreshAfter();
    }}
  />
)}


{rejectTarget && (
  <RejectItemDialog
    open
    onClose={() => setRejectTarget(null)}
    onSubmit={async (reason) => {
      await jpost(`${BASE_URL}/reject_item.php`, {
        inv_order_item_id: rejectTarget.id,
        reason,
      });

      setRejectTarget(null);
      await refreshAfter();

      // 🔔 Force instant notifications (toast + bell)
      triggerNotificationRefresh();
    }}
  />
)}


      {editTarget && (
        <EditRequestedQtyDialog
          open
          current={editTarget.current}
          min={editTarget.min}
          onClose={() => setEditTarget}
          onSubmit={async (newQty) => {
            await jpost(`${BASE_URL}/update_order_item_quantity.php`, {
              inv_order_item_id: editTarget.id,
              new_quantity: newQty,
              actor: username,
            });
            setEditTarget(null);
            await refreshAfter();
          }}
        />
      )}
    </>
  );
}