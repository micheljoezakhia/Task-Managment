import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Input } from "@/components/ui/shadcn_components/input";
import { 
  ShoppingCart,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
  Activity,
  AlertTriangle,
  Package,
  Building2,
  Calendar,
  User,
  Filter,
  X,
  Search,
  TrendingDown
} from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ProcurementsAnalytics({ filters }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Brand filter state
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [brandSearchQuery, setBrandSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    if (!filters?.scope) return;
    if ((filters.scope === 'user' || filters.scope === 'team') && !filters.scopeId) return;

    setLoading(true);

    const params = new URLSearchParams({ scope: filters.scope });
    if (filters.from) params.append("from", filters.from);
    if (filters.to) params.append("to", filters.to);
    if (filters.teamId) params.append("team_id", filters.teamId);
    if (filters.scopeId !== null && filters.scopeId !== undefined) {
      params.append("scope_id", filters.scopeId);
    }

    fetch(`${BASE_URL}/statistics/inventory/stats_inventory_procurements.php?${params.toString()}`)
      .then(res => res.json())
      .then(json => {
        if (json.success) {
          setData(json.data);
        } else {
          console.error("Procurements analytics error:", json.error);
          setData(null);
        }
      })
      .catch(err => {
        console.error("Procurements analytics fetch failed:", err);
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [filters]);

  // Filter brands based on search query
  const filteredBrands = useMemo(() => {
    if (!data?.all_brands) return [];
    if (!brandSearchQuery) return data.all_brands;
    
    return data.all_brands.filter(brand => 
      brand.toLowerCase().includes(brandSearchQuery.toLowerCase())
    );
  }, [data?.all_brands, brandSearchQuery]);

  // Client-side filtering of products by brand - INSTANT!
  const displayedProducts = useMemo(() => {
    if (!data?.top_products) return [];
    if (selectedBrand === "all") return data.top_products;
    
    return data.top_products.filter(product => product.brand === selectedBrand);
  }, [data?.top_products, selectedBrand]);

  const handleBrandSelect = (brand) => {
    setSelectedBrand(brand);
    setIsDropdownOpen(false);
    setBrandSearchQuery("");
  };

  if (loading || !data) {
    return (
      <Card>
        <CardContent className="p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            <p className="text-sm font-medium text-muted-foreground">Loading procurement analytics...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const fulfillmentRate = data.items_summary.total_ordered_qty > 0
    ? Math.round((data.items_summary.total_received_qty / data.items_summary.total_ordered_qty) * 100)
    : 0;

  return (
    <div className="space-y-6">
      
      {/* All Time Indicator */}
      {data.is_all_time && (
        <div className="flex items-center justify-center">
          <Badge variant="secondary" className="px-4 py-1.5">
            <Activity className="w-3.5 h-3.5 mr-1.5" />
            All-time Statistics
          </Badge>
        </div>
      )}

      {/* ========================================= */}
      {/* PROCUREMENT OVERVIEW KPIs               */}
      {/* ========================================= */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <KPICard 
          title="Total Procurements" 
          value={data.overview.total_procurements} 
          icon={ShoppingCart} 
          iconColor="text-blue-600" 
          iconBg="bg-blue-50"
        />
        <KPICard 
          title="Pending" 
          value={data.overview.pending_count} 
          icon={Clock} 
          iconColor="text-amber-600" 
          iconBg="bg-amber-50"
        />
        <KPICard 
          title="Delivered" 
          value={data.overview.delivered_count} 
          icon={CheckCircle2} 
          iconColor="text-emerald-600" 
          iconBg="bg-emerald-50"
        />
        <KPICard 
          title="Cancelled" 
          value={data.overview.cancelled_count} 
          icon={XCircle} 
          iconColor="text-red-600" 
          iconBg="bg-red-50"
        />
        <KPICard 
          title="Avg Delay" 
          value={`${data.overview.avg_delivery_delay_days} days`}
          icon={Calendar} 
          iconColor="text-purple-600" 
          iconBg="bg-purple-50"
        />
      </div>

      {/* ========================================= */}
      {/* ITEMS SUMMARY KPIs                      */}
      {/* ========================================= */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KPICard 
          title="Total Ordered" 
          value={data.items_summary.total_ordered_qty} 
          icon={Package} 
          iconColor="text-indigo-600" 
          iconBg="bg-indigo-50"
        />
        <KPICard 
          title="Total Received" 
          value={data.items_summary.total_received_qty} 
          icon={CheckCircle2} 
          iconColor="text-teal-600" 
          iconBg="bg-teal-50"
        />
        <KPICard 
          title="Unique Products" 
          value={data.items_summary.unique_products_count} 
          icon={Package} 
          iconColor="text-cyan-600" 
          iconBg="bg-cyan-50"
        />
        <KPICard 
          title="Fulfillment Rate" 
          value={`${fulfillmentRate}%`}
          icon={TrendingUp} 
          iconColor="text-emerald-600" 
          iconBg="bg-emerald-50"
        />
      </div>

      {/* ========================================= */}
      {/* TWO COLUMN LAYOUT                       */}
      {/* ========================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        
        {/* TOP SUPPLIERS */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <div className="p-2 bg-indigo-50 rounded-lg">
                  <Building2 className="w-4 h-4 text-indigo-600" />
                </div>
                Top Suppliers
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {data.top_suppliers.length} Suppliers
              </Badge>
            </div>
          </CardHeader>
          <Separator />
          
          <CardContent className="pt-4">
            {data.top_suppliers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="p-3 bg-gray-100 rounded-full mb-3">
                  <Building2 className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-900">No suppliers found</p>
                <p className="text-xs text-gray-500 mt-1">No procurement activity in this period</p>
              </div>
            ) : (
              <div className="space-y-3">
                {data.top_suppliers.slice(0, 10).map((supplier, index) => (
                  <div 
                    key={supplier.supplier_id} 
                    className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-indigo-50/50 to-transparent border border-indigo-100/50 hover:border-indigo-200 transition-colors"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                        #{index + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900 truncate">{supplier.name}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                          <span className="text-emerald-600 font-medium">{supplier.delivered_count} delivered</span>
                          <span className="text-gray-300">•</span>
                          <span className="text-amber-600 font-medium">{supplier.pending_count} pending</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="text-base font-bold text-indigo-600">{supplier.procurement_count}</p>
                      <p className="text-xs text-gray-500">orders</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* TOP PROCURED PRODUCTS */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <div className="p-2 bg-blue-50 rounded-lg">
                  <Package className="w-4 h-4 text-blue-600" />
                </div>
                Most Procured Products
                {selectedBrand !== "all" && (
                  <Badge variant="outline" className="ml-2 text-xs bg-blue-50 text-blue-700 border-blue-200">
                    {selectedBrand}
                  </Badge>
                )}
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {displayedProducts.length > 10 ? "Top 10" : `${displayedProducts.length} Total`}
              </Badge>
            </div>
          </CardHeader>
          <Separator />

          {/* Brand Filter inside card */}
          {data.all_brands && data.all_brands.length > 0 && (
            <>
              <CardContent className="pt-4 pb-2">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2 text-sm text-gray-600">
                    <Filter className="w-4 h-4" />
                    <span className="font-medium">Filter:</span>
                  </div>
                  
                  {/* Brand Dropdown */}
                  <div className="relative flex-1">
                    <button
                      onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-md text-left flex items-center justify-between hover:border-blue-300 transition-colors"
                    >
                      <span className="text-sm text-gray-900 truncate">
                        {selectedBrand === "all" ? "All Brands" : selectedBrand}
                      </span>
                      <Filter className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-2" />
                    </button>

                    {isDropdownOpen && (
                      <>
                        {/* Backdrop */}
                        <div 
                          className="fixed inset-0 z-40" 
                          onClick={() => setIsDropdownOpen(false)}
                        />
                        
                        {/* Dropdown Menu */}
                        <div className="absolute top-full mt-1 w-full bg-white border border-gray-200 rounded-md shadow-lg z-50 overflow-hidden">
                          {/* Search Bar */}
                          <div className="p-2 border-b border-gray-100 bg-gray-50">
                            <div className="relative">
                              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                              <Input
                                type="text"
                                placeholder="Search brands..."
                                value={brandSearchQuery}
                                onChange={(e) => setBrandSearchQuery(e.target.value)}
                                className="pl-8 h-8 text-sm"
                                autoFocus
                              />
                            </div>
                          </div>

                          {/* Brand List */}
                          <div className="max-h-[250px] overflow-y-auto">
                            {/* All Brands Option */}
                            <button
                              onClick={() => handleBrandSelect("all")}
                              className={`
                                w-full px-3 py-2 text-left text-sm font-medium transition-colors
                                flex items-center justify-between
                                ${selectedBrand === "all" 
                                  ? "bg-blue-50 text-blue-700" 
                                  : "hover:bg-gray-50 text-gray-700"
                                }
                              `}
                            >
                              <span>All Brands</span>
                              {selectedBrand === "all" && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                              )}
                            </button>

                            <Separator />

                            {/* Individual Brands */}
                            {filteredBrands.length === 0 ? (
                              <div className="px-3 py-6 text-center">
                                <p className="text-xs text-gray-500">No brands found</p>
                              </div>
                            ) : (
                              filteredBrands.map(brand => (
                                <button
                                  key={brand}
                                  onClick={() => handleBrandSelect(brand)}
                                  className={`
                                    w-full px-3 py-2 text-left text-sm transition-colors
                                    flex items-center justify-between
                                    ${selectedBrand === brand 
                                      ? "bg-blue-50 text-blue-700 font-medium" 
                                      : "hover:bg-gray-50 text-gray-700"
                                    }
                                  `}
                                >
                                  <span className="truncate">{brand}</span>
                                  {selectedBrand === brand && (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 ml-2" />
                                  )}
                                </button>
                              ))
                            )}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Clear Button */}
                  {selectedBrand !== "all" && (
                    <button
                      onClick={() => setSelectedBrand("all")}
                      className="px-2.5 py-2 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-md transition-colors flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      Clear
                    </button>
                  )}
                </div>

                {/* Filter Stats */}
                {selectedBrand !== "all" && (
                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <p className="text-xs text-gray-600">
                      Showing <span className="font-semibold text-blue-600">{displayedProducts.length}</span> products from <span className="font-semibold">{selectedBrand}</span>
                    </p>
                  </div>
                )}
              </CardContent>
              <Separator />
            </>
          )}
          
          <CardContent className="pt-4">
            {displayedProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="p-3 bg-gray-100 rounded-full mb-3">
                  <Package className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-900">No products found</p>
                <p className="text-xs text-gray-500 mt-1">
                  {selectedBrand === "all"
                    ? "No procurement activity in this period"
                    : `No procured products for "${selectedBrand}"`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedProducts.slice(0, 10).map((product, index) => (
                  <div 
                    key={product.product_id} 
                    className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-blue-50/50 to-transparent border border-blue-100/50 hover:border-blue-200 transition-colors"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                        #{index + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-gray-900 truncate">{product.name}</p>
                        <p className="text-xs text-gray-500">
                          {product.brand} · {product.category}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="text-base font-bold text-blue-600">{product.total_ordered}</p>
                      <p className="text-xs text-gray-500">{product.procurement_count} orders</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* OVERDUE PROCUREMENTS */}
        <Card className="xl:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <div className="p-2 bg-red-50 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                </div>
                Overdue Procurements
              </CardTitle>
              <Badge variant="outline" className="text-xs border-red-200 text-red-700">
                {data.overdue_procurements.length} Overdue
              </Badge>
            </div>
          </CardHeader>
          <Separator />
          
          <CardContent className="pt-4">
            {data.overdue_procurements.length === 0 ? (
              <div className="flex items-center gap-2 p-4 rounded-lg bg-emerald-50 border border-emerald-100">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <p className="text-sm font-medium text-emerald-700">No overdue procurements!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {data.overdue_procurements.map((procurement) => (
                  <div 
                    key={procurement.procurement_id} 
                    className="p-3 rounded-lg border border-red-100 bg-red-50/30 hover:bg-red-50/50 transition-colors"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="text-sm font-semibold text-gray-900">Procurement #{procurement.procurement_id}</p>
                          <Badge variant="outline" className="text-[10px] border-red-300 text-red-700 bg-red-100">
                            {procurement.days_overdue} days overdue
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-gray-600 mt-1">
                          <span className="flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            {procurement.supplier_name || "No supplier"}
                          </span>
                          <span className="flex items-center gap-1">
                            <User className="w-3 h-3" />
                            {procurement.username}
                          </span>
                          <span className="flex items-center gap-1">
                            <Package className="w-3 h-3" />
                            {procurement.item_count} items
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <p className="text-xs text-gray-500">Expected</p>
                        <p className="text-sm font-semibold text-gray-900">{procurement.expected_date}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* PROCUREMENT vs DEMAND GAP */}
        {data.procurement_gap && data.procurement_gap.length > 0 && (
          <Card className="xl:col-span-2">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <div className="p-2 bg-orange-50 rounded-lg">
                      <TrendingDown className="w-4 h-4 text-orange-600" />
                    </div>
                    Under-Procurement Alert
                  </CardTitle>
                  <p className="text-xs text-gray-500 mt-1 ml-10">
                    Products where procurement is less than internal demand
                  </p>
                </div>
                <Badge variant="outline" className="text-xs border-orange-200 text-orange-700">
                  {data.procurement_gap.length} Products
                </Badge>
              </div>
            </CardHeader>
            <Separator />
            
            <CardContent className="pt-4">
              <div className="space-y-3">
                {data.procurement_gap.map((item) => (
                  <div 
                    key={item.product_id} 
                    className="p-4 rounded-lg border border-orange-100 bg-gradient-to-r from-orange-50/50 to-transparent hover:border-orange-200 transition-colors"
                  >
                    {/* Product Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-gray-900 truncate">{item.name}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {item.brand} · {item.category}
                        </p>
                      </div>
                      <Badge variant="outline" className="shrink-0 ml-3 border-orange-300 text-orange-700 bg-orange-100">
                        {item.gap_percentage}% shortage
                      </Badge>
                    </div>

                    {/* Metrics Grid */}
                    <div className="grid grid-cols-3 gap-4 mb-3">
                      {/* Procured */}
                      <div className="text-center p-2 rounded bg-blue-50 border border-blue-100">
                        <p className="text-xs text-gray-600 mb-1">Procured</p>
                        <p className="text-lg font-bold text-blue-600">{item.total_procured}</p>
                        <p className="text-[10px] text-gray-500">Avg: {item.avg_procurement_qty}/order</p>
                      </div>

                      {/* Requested (Demand) */}
                      <div className="text-center p-2 rounded bg-emerald-50 border border-emerald-100">
                        <p className="text-xs text-gray-600 mb-1">Requested</p>
                        <p className="text-lg font-bold text-emerald-600">{item.total_requested}</p>
                        <p className="text-[10px] text-gray-500">Avg: {item.avg_requested_qty}/order</p>
                      </div>

                      {/* Gap */}
                      <div className="text-center p-2 rounded bg-orange-50 border border-orange-100">
                        <p className="text-xs text-gray-600 mb-1">Shortage</p>
                        <p className="text-lg font-bold text-orange-600">{item.shortage_gap}</p>
                        <p className="text-[10px] text-gray-500">Units short</p>
                      </div>
                    </div>

                    {/* Recommendation */}
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-orange-50/50 border border-orange-200">
                      <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" />
                      <p className="text-xs text-orange-700">
                        <span className="font-semibold">Recommendation:</span> Increase procurement to at least{" "}
                        <span className="font-bold">{item.avg_requested_qty}</span> units per order
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  );
}

// KPI Card Component
function KPICard({ title, value, icon: Icon, iconColor, iconBg }) {
  return (
    <Card className="hover:shadow-md transition-shadow duration-200">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className={`p-2.5 ${iconBg} rounded-lg`}>
            <Icon className={`w-4 h-4 ${iconColor}`} />
          </div>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <p className="text-2xl font-bold text-foreground">
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}