import { useEffect, useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/shadcn_components/card";
import { Separator } from "@/components/ui/shadcn_components/separator";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Input } from "@/components/ui/shadcn_components/input";
import { 
  Package, 
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Activity,
  PackageX,
  BarChart3,
  Award,
  Filter,
  X,
  Search,
  Building2
} from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ProductsAnalytics({ filters }) {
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
    if (selectedBrand && selectedBrand !== "all") {
      params.append("brand", selectedBrand);
    }

    fetch(`${BASE_URL}/statistics/inventory/stats_inventory_products.php?${params.toString()}`)
      .then(res => res.json())
      .then(json => {
        if (json.success) {
          setData(json.data);
        } else {
          console.error("Products analytics error:", json.error);
          setData(null);
        }
      })
      .catch(err => {
        console.error("Products analytics fetch failed:", err);
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [filters, selectedBrand]);

  // Filter brands based on search query
  const filteredBrands = useMemo(() => {
    if (!data?.all_brands) return [];
    if (!brandSearchQuery) return data.all_brands;
    
    return data.all_brands.filter(brand => 
      brand.toLowerCase().includes(brandSearchQuery.toLowerCase())
    );
  }, [data?.all_brands, brandSearchQuery]);

  // Use server-side filtered products directly
  const displayedIssuedProducts = data?.top_products?.most_issued || [];
  const displayedRequestedProducts = data?.top_products?.most_requested || [];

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
            <p className="text-sm font-medium text-muted-foreground">Loading product analytics...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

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
      {/* INVENTORY HEALTH KPIs                   */}
      {/* ========================================= */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <KPICard 
          title="Total Products" 
          value={data.inventory_health.total_products} 
          icon={Package} 
          iconColor="text-blue-600" 
          iconBg="bg-blue-50"
        />
        <KPICard 
          title="In Stock" 
          value={data.inventory_health.in_stock} 
          icon={CheckCircle2} 
          iconColor="text-emerald-600" 
          iconBg="bg-emerald-50"
        />
        <KPICard 
          title="Out of Stock" 
          value={data.inventory_health.out_of_stock} 
          icon={XCircle} 
          iconColor="text-red-600" 
          iconBg="bg-red-50"
        />
        <KPICard 
          title="Low Stock" 
          value={data.inventory_health.low_stock} 
          icon={AlertCircle} 
          iconColor="text-amber-600" 
          iconBg="bg-amber-50"
        />
        <KPICard 
          title="Stock Accuracy" 
          value={`${data.inventory_health.stock_accuracy}%`} 
          icon={BarChart3} 
          iconColor="text-purple-600" 
          iconBg="bg-purple-50"
        />
      </div>

      {/* ========================================= */}
      {/* BRAND FILTER DROPDOWN                   */}
      {/* ========================================= */}
      {data.all_brands && data.all_brands.length > 0 && (
        <Card className="border-2 border-blue-100 bg-gradient-to-br from-blue-50/50 to-indigo-50/30">
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Building2 className="w-5 h-5 text-blue-600 shrink-0" />
                <span className="text-sm font-semibold text-gray-900">Brand Filter</span>
              </div>
              
              {/* Brand Dropdown */}
              <div className="relative min-w-[280px]">
                <button
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-full px-4 py-2.5 bg-white border-2 border-gray-200 rounded-lg text-left flex items-center justify-between hover:border-blue-300 transition-colors"
                >
                  <span className="text-sm font-medium text-gray-900 truncate">
                    {selectedBrand === "all" ? "All Brands" : selectedBrand}
                  </span>
                  <Filter className="w-4 h-4 text-gray-400 shrink-0 ml-2" />
                </button>

                {isDropdownOpen && (
                  <>
                    {/* Backdrop */}
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setIsDropdownOpen(false)}
                    />
                    
                    {/* Dropdown Menu */}
                    <div className="absolute top-full mt-2 w-full bg-white border border-gray-200 rounded-lg shadow-xl z-50 overflow-hidden">
                      {/* Search Bar */}
                      <div className="p-3 border-b border-gray-100 bg-gray-50">
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <Input
                            type="text"
                            placeholder="Search brands..."
                            value={brandSearchQuery}
                            onChange={(e) => setBrandSearchQuery(e.target.value)}
                            className="pl-9 h-9 text-sm"
                            autoFocus
                          />
                        </div>
                      </div>

                      {/* Brand List */}
                      <div className="max-h-[300px] overflow-y-auto">
                        {/* All Brands Option */}
                        <button
                          onClick={() => handleBrandSelect("all")}
                          className={`
                            w-full px-4 py-2.5 text-left text-sm font-medium transition-colors
                            flex items-center justify-between group
                            ${selectedBrand === "all" 
                              ? "bg-blue-50 text-blue-700 border-l-4 border-blue-600" 
                              : "hover:bg-gray-50 text-gray-700 border-l-4 border-transparent"
                            }
                          `}
                        >
                          <span>All Brands</span>
                          {selectedBrand === "all" && (
                            <CheckCircle2 className="w-4 h-4 text-blue-600" />
                          )}
                        </button>

                        <Separator />

                        {/* Individual Brands */}
                        {filteredBrands.length === 0 ? (
                          <div className="px-4 py-8 text-center">
                            <p className="text-sm text-gray-500">No brands found</p>
                          </div>
                        ) : (
                          filteredBrands.map(brand => (
                            <button
                              key={brand}
                              onClick={() => handleBrandSelect(brand)}
                              className={`
                                w-full px-4 py-2.5 text-left text-sm transition-colors
                                flex items-center justify-between group
                                ${selectedBrand === brand 
                                  ? "bg-blue-50 text-blue-700 border-l-4 border-blue-600 font-medium" 
                                  : "hover:bg-gray-50 text-gray-700 border-l-4 border-transparent"
                                }
                              `}
                            >
                              <span className="truncate">{brand}</span>
                              {selectedBrand === brand && (
                                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 ml-2" />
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
                  className="px-3 py-2 text-xs font-medium text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>

            {/* Filter Stats */}
            {selectedBrand !== "all" && (
              <div className="mt-3 pt-3 border-t border-blue-100 flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-blue-600" />
                  <p className="text-xs text-gray-600">
                    <span className="font-semibold text-blue-600">{displayedIssuedProducts.length}</span> issued
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-600" />
                  <p className="text-xs text-gray-600">
                    <span className="font-semibold text-emerald-600">{displayedRequestedProducts.length}</span> requested
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* ========================================= */}
      {/* TWO COLUMN LAYOUT                       */}
      {/* ========================================= */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        
        {/* TOP ISSUED PRODUCTS */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <div className="p-2 bg-blue-50 rounded-lg">
                  <Award className="w-4 h-4 text-blue-600" />
                </div>
                Top Issued Products
                {selectedBrand !== "all" && (
                  <Badge variant="outline" className="ml-2 text-xs bg-blue-50 text-blue-700 border-blue-200">
                    {selectedBrand}
                  </Badge>
                )}
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {displayedIssuedProducts.length > 10 ? "Top 10" : `${displayedIssuedProducts.length} Total`}
              </Badge>
            </div>
          </CardHeader>
          <Separator />
          
          <CardContent className="pt-4">
            {displayedIssuedProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="p-3 bg-gray-100 rounded-full mb-3">
                  <Package className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-900">No issued products found</p>
                <p className="text-xs text-gray-500 mt-1">
                  {selectedBrand === "all" 
                    ? "No products have been issued in this period" 
                    : `No issued products for "${selectedBrand}"`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedIssuedProducts.slice(0, 10).map((product, index) => (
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
                      <p className="text-base font-bold text-blue-600">{product.total_issued}</p>
                      <p className="text-xs text-gray-500">{product.order_count} orders</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* TOP REQUESTED PRODUCTS */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <div className="p-2 bg-emerald-50 rounded-lg">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                Most Requested Products
                {selectedBrand !== "all" && (
                  <Badge variant="outline" className="ml-2 text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
                    {selectedBrand}
                  </Badge>
                )}
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {displayedRequestedProducts.length > 10 ? "Top 10" : `${displayedRequestedProducts.length} Total`}
              </Badge>
            </div>
          </CardHeader>
          <Separator />
          
          <CardContent className="pt-4">
            {displayedRequestedProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="p-3 bg-gray-100 rounded-full mb-3">
                  <TrendingUp className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-900">No requested products found</p>
                <p className="text-xs text-gray-500 mt-1">
                  {selectedBrand === "all"
                    ? "No products have been requested in this period"
                    : `No requested products for "${selectedBrand}"`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {displayedRequestedProducts.slice(0, 10).map((product, index) => (
                  <div 
                    key={product.product_id} 
                    className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-emerald-50/50 to-transparent border border-emerald-100/50 hover:border-emerald-200 transition-colors"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-white flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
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
                      <p className="text-base font-bold text-emerald-600">{product.total_requested}</p>
                      <p className="text-xs text-gray-500">{product.order_count} orders</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* High Return Rate */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <div className="p-2 bg-amber-50 rounded-lg">
                  <PackageX className="w-4 h-4 text-amber-600" />
                </div>
                High Return Rate
              </CardTitle>
              <Badge variant="outline" className="text-xs">
                {data.stock_issues.high_return_rate.length} Products
              </Badge>
            </div>
          </CardHeader>
          <Separator />
          <CardContent className="pt-4">
            {data.stock_issues.high_return_rate.length === 0 ? (
              <div className="flex items-center gap-2 p-4 rounded-lg bg-emerald-50 border border-emerald-100">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <p className="text-sm font-medium text-emerald-700">No high return rates detected!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {data.stock_issues.high_return_rate.slice(0, 5).map((product) => (
                  <div key={product.product_id} className="p-3 rounded-lg border bg-muted/50 hover:bg-muted/80 transition-colors">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{product.name}</p>
                        <p className="text-xs text-muted-foreground">{product.brand}</p>
                      </div>
                      <Badge variant="outline" className="text-[10px] shrink-0 ml-2 border-amber-300 text-amber-700 bg-amber-50">
                        {product.return_rate}% return
                      </Badge>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">
                        Issued: {product.total_issued}
                      </span>
                      <span className="text-amber-600 font-medium">
                        Returned: {product.total_returned}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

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