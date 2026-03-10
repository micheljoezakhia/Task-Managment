import React, { useEffect, useState, useMemo } from "react";
import { useLocation } from "react-router-dom";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/shadcn_components/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Input } from "@/components/ui/shadcn_components/input";
import { Label } from "@/components/ui/shadcn_components/label";
import { Loader2, Package, Filter, Search, X, ChevronDown, ChevronRight, BarChart3, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import { ArrowLeft } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/shadcn_components/tabs";
import ReturnRequestDialog from "./ReturnRequestDialog";
import { useAuth } from "@/hooks/useAuth";
import ReturnCartDialog from "./ReturnCartDialog";
import ProjectReportAggregatedView from "./ProjectReportAggregatedView";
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

export default function ProjectOrderReport({ projectId, projectName, onCreateNewOrder }) {
  // 🔥 Get navigation state to check for initialReportMode
  const location = useLocation();
  const initialReportMode = location.state?.initialReportMode || "orders";

  // ========================================
  // EXISTING STATE - UNTOUCHED
  // ========================================
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [returnTarget, setReturnTarget] = useState(null);
  const { userId } = useAuth();
  const [returnCart, setReturnCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [expandedOrders, setExpandedOrders] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState("");

  // ========================================
  // MODIFIED: Use initialReportMode from navigation
  // ========================================
  const [viewMode, setViewMode] = useState(initialReportMode); // ✅ Start in aggregated if coming from task
  const [aggregatedItems, setAggregatedItems] = useState([]);

  // ========================================
  // EXISTING EFFECT - ENHANCED (NOT REPLACED)
  // ========================================
  useEffect(() => {
    if (!projectId) return;

    let abort = false;

    async function load() {
      setLoading(true);
      setError("");
      try {
        // EXISTING: Load order-based data
        const data = await jget(
          `${BASE_URL}/project_order_report.php?project_id=${encodeURIComponent(
            projectId
          )}`
        );
        
        // NEW: Try to load aggregated data (fails gracefully)
        let aggData = { items: [] };
        try {
          aggData = await jget(
            `${BASE_URL}/project_report_aggregated.php?project_id=${encodeURIComponent(
              projectId
            )}`
          );
        } catch (e) {
          // Silently fail - Excel view just won't be available
          console.warn("Aggregated view unavailable:", e);
        }

        if (!abort) {
          setOrders(data.orders || []);
          setAggregatedItems(aggData.items || []); // NEW
          
          // EXISTING: Auto-expand first order
          if (data.orders && data.orders.length > 0) {
            setExpandedOrders(new Set([data.orders[0].order_id]));
          }
        }
      } catch (e) {
        if (!abort) setError(e.message || "Failed to load report");
      } finally {
        if (!abort) setLoading(false);
      }
    }

    load();
    return () => {
      abort = true;
    };
  }, [projectId]);

  // ========================================
  // EXISTING FUNCTIONS - COMPLETELY UNTOUCHED
  // ========================================
  const toggleOrder = (orderId) => {
    setExpandedOrders((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  };

  const filteredOrders = useMemo(() => {
    if (!searchTerm.trim()) return orders;

    const search = searchTerm.toLowerCase();
    return orders
      .map((order) => {
        const filteredItems = order.items.filter((item) =>
          item.product_name?.toLowerCase().includes(search)
        );

        if (filteredItems.length > 0) {
          return {
            ...order,
            items: filteredItems,
            item_count: filteredItems.length,
          };
        }
        return null;
      })
      .filter(Boolean);
  }, [orders, searchTerm]);

  const hasActiveFilters = searchTerm.trim() !== "";

  const clearFilters = () => {
    setSearchTerm("");
  };

  // ========================================
  // RENDER - EXISTING LOGIC WITH VIEW TOGGLE
  // ========================================
  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Package className="h-5 w-5 text-muted-foreground" />
            Project Materials Report
          </CardTitle>

          {projectName && (
            <p className="text-sm text-muted-foreground">
              All Items Ordered For{" "}
              <span className="font-medium text-foreground">
                {projectName}
              </span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* EXISTING: Create new order button */}
            {onCreateNewOrder && (
              <Button
                variant="ghost"
                size="sm"
                className="flex items-center gap-1 text-muted-foreground hover:text-foreground"
                onClick={onCreateNewOrder}
                title="Create a new order for this project"
              >
                <ArrowLeft className="h-4 w-4" />
                Create a new Order
              </Button>
            )}
            
            {/* EXISTING: Return cart button */}
            {returnCart.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setCartOpen(true)}
              >
                Return Cart ({returnCart.length})
              </Button>
            )}
          </div>

          {/* NEW: View toggle (only if aggregated data available) */}
          {aggregatedItems.length > 0 && (
            <Tabs value={viewMode} onValueChange={setViewMode}>
              <TabsList>
                <TabsTrigger value="orders" className="gap-2">
                  <ListOrdered className="h-4 w-4" />
                  Return View
                </TabsTrigger>
                <TabsTrigger value="aggregated" className="gap-2">
                  <BarChart3 className="h-4 w-4" />
                  Report View
                </TabsTrigger>
              </TabsList>
            </Tabs>
          )}
        </div>

        {/* EXISTING: Filter Section - Only show in orders view */}
        {viewMode === "orders" && !loading && !error && orders.length > 0 && (
          <div className="border rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter size={18} className="text-muted-foreground" />
                <span className="font-medium">Filters</span>
              </div>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X size={14} />
                  Clear All
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label className="block text-sm font-medium">Search</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search products..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="text-sm text-muted-foreground">
                Showing {filteredOrders.length} of {orders.length} orders
              </div>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent>
        {/* EXISTING: Loading state */}
        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading report…
          </div>
        )}

        {/* EXISTING: Error state */}
        {error && (
          <div className="text-sm text-red-600">
            {error}
          </div>
        )}

        {/* EXISTING/NEW: Content based on view */}
        {!loading && !error && (
          <>
            {viewMode === "orders" ? (
              /* EXISTING: Order view - EXACT SAME AS BEFORE */
              <>
                {orders.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    No orders have been placed for this project yet.
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="text-sm font-medium">No orders match your search</div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Try adjusting your search term
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((order) => {
                      const isExpanded = expandedOrders.has(order.order_id);
                      
                      return (
                        <div
                          key={order.order_id}
                          className="border rounded-lg overflow-hidden"
                        >
                          {/* ORDER HEADER */}
                          <div
                            className="bg-muted/30 p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                            onClick={() => toggleOrder(order.order_id)}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <button className="text-muted-foreground hover:text-foreground">
                                  {isExpanded ? (
                                    <ChevronDown className="h-5 w-5" />
                                  ) : (
                                    <ChevronRight className="h-5 w-5" />
                                  )}
                                </button>
                                
                                <div>
                                  <div className="font-medium">
                                    Order #{order.order_id}
                                    <Badge variant="outline" className="ml-2">
                                      {order.order_status}
                                    </Badge>
                                  </div>
                                  <div className="text-sm text-muted-foreground">
                                    {order.order_date} • {order.ordered_by} • {order.item_count} items
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* ORDER ITEMS TABLE */}
                          {isExpanded && (
                            <div className="overflow-x-auto">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Product</TableHead>
                                    <TableHead className="text-right">Ordered</TableHead>
                                    <TableHead className="text-right">Issued</TableHead>
                                    <TableHead className="text-right">Returned</TableHead>
                                    <TableHead className="text-right">Net Issued</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                  </TableRow>
                                </TableHeader>

                                <TableBody>
                                  {order.items.map((item) => (
                                    <TableRow key={item.order_item_id}>
                                      <TableCell className="font-medium">
                                        {item.product_name}
                                        {item.is_cable && (
                                          <Badge variant="secondary" className="ml-2 text-xs">
                                            Cable
                                          </Badge>
                                        )}
                                      </TableCell>

                                      <TableCell className="text-right">
                                        {item.requested}
                                      </TableCell>

                                      <TableCell className="text-right">
                                        {item.issued}
                                      </TableCell>

                                      <TableCell className="text-right">
                                        {item.returned > 0 ? (
                                          <Badge variant="secondary">
                                            {item.returned}
                                          </Badge>
                                        ) : (
                                          <span className="text-muted-foreground">0</span>
                                        )}
                                      </TableCell>

                                      <TableCell className="text-right font-medium">
                                        {item.net_issued}
                                      </TableCell>

                                      {/* ACTIONS */}
                                      <TableCell className="text-right">
                                        {item.net_issued > 0 && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                              setReturnTarget({
                                                order_item_id: item.order_item_id,
                                                product_id: item.product_id,
                                                product_name: item.product_name,
                                                max: item.net_issued,
                                                is_cable: item.is_cable,
                                                cable_allocations: item.cable_allocations,
                                                order_id: order.order_id,
                                                order_date: order.order_date,
                                              })
                                            }
                                          >
                                            Return
                                          </Button>
                                        )}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              /* NEW: Aggregated view for Excel */
              <ProjectReportAggregatedView
                items={aggregatedItems}
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
              />
            )}
          </>
        )}
      </CardContent>
      
      {/* EXISTING: Return Request Dialog - UNTOUCHED */}
      {returnTarget && (
        <ReturnRequestDialog
          open
          orderItemId={returnTarget.order_item_id}
          productName={returnTarget.product_name}
          max={returnTarget.max}
          isCable={returnTarget.is_cable}
          cableAllocations={returnTarget.cable_allocations}
          orderInfo={{
            order_id: returnTarget.order_id,
            order_date: returnTarget.order_date,
          }}
          onClose={() => setReturnTarget(null)}
          onSubmit={({ qty, note, cable_returns }) => {
            setReturnCart((prev) => {
              const existing = prev.find(
                (p) => p.order_item_id === returnTarget.order_item_id
              );

              if (existing) {
                return prev.map((p) =>
                  p.order_item_id === returnTarget.order_item_id
                    ? {
                        ...p,
                        qty: Math.min(p.max, p.qty + qty),
                        note: note || p.note,
                        cable_returns: cable_returns || p.cable_returns,
                      }
                    : p
                );
              }

              return [
                ...prev,
                {
                  order_item_id: returnTarget.order_item_id,
                  product_id: returnTarget.product_id,
                  product_name: returnTarget.product_name,
                  qty,
                  max: returnTarget.max,
                  note: note || "",
                  is_cable: returnTarget.is_cable,
                  cable_returns: cable_returns || null,
                  order_id: returnTarget.order_id,
                },
              ];
            });

            setReturnTarget(null);
          }}
        />
      )}

      {/* EXISTING: Return Cart Dialog - UNTOUCHED */}
      <ReturnCartDialog
        open={cartOpen}
        cart={returnCart}
        setCart={setReturnCart}
        onClose={() => setCartOpen(false)}
        onSubmit={async () => {
          await fetch(`${BASE_URL}/create_project_return_requests_bulk.php`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              project_id: projectId,
              requested_by: userId,
              items: returnCart.map(i => ({
                order_item_id: i.order_item_id,
                product_id: i.product_id,
                requested_qty: i.qty,
                note: i.note,
                cable_returns: i.cable_returns,
              })),
            }),
          });

          setReturnCart([]);
          setCartOpen(false);
          triggerNotificationRefresh();
        }}
      />
    </Card>
  );
}