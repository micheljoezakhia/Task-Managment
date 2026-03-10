import React, { useMemo } from "react";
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
import { Filter, Search, X } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";

export default function ProjectReportAggregatedView({
  items = [],
  searchTerm,
  setSearchTerm,
}) {
  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return items;
    const search = searchTerm.toLowerCase();
    return items.filter(
      (item) =>
        item.product_name?.toLowerCase().includes(search) ||
        item.brand?.toLowerCase().includes(search) ||
        item.category?.toLowerCase().includes(search) ||
        item.subcategory?.toLowerCase().includes(search) ||
        String(item.acc_code ?? "").includes(search)
    );
  }, [items, searchTerm]);

  const hasActiveFilters = searchTerm.trim() !== "";
  const clearFilters = () => setSearchTerm("");

  const totals = useMemo(
    () =>
      filteredItems.reduce(
        (acc, item) => ({
          ordered:  acc.ordered  + (item.total_ordered  || 0),
          issued:   acc.issued   + (item.total_issued   || 0),
          returned: acc.returned + (item.total_returned || 0),
          net:      acc.net      + (item.net_issued     || 0),
        }),
        { ordered: 0, issued: 0, returned: 0, net: 0 }
      ),
    [filteredItems]
  );

  return (
    <div className="space-y-4">
      {/* Filter Section */}
      {items.length > 0 && (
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
                  placeholder="Search products, brand, acc code..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="text-sm text-muted-foreground">
              Showing {filteredItems.length} of {items.length} products
            </div>
          )}
        </div>
      )}

      {/* Summary Stats */}
      {filteredItems.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-muted/30 rounded-lg border">
          <div>
            <div className="text-xs text-muted-foreground mb-1">Total Products</div>
            <div className="text-lg font-semibold">{filteredItems.length}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Total Ordered</div>
            <div className="text-lg font-semibold">{totals.ordered.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Total Issued</div>
            <div className="text-lg font-semibold">{totals.issued.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Net Issued</div>
            <div className="text-lg font-semibold">{totals.net.toFixed(2)}</div>
          </div>
        </div>
      )}

      {/* Table */}
      {filteredItems.length === 0 ? (
        <div className="text-center py-8">
          <div className="text-sm font-medium">
            {hasActiveFilters ? "No products match your search" : "No items ordered yet"}
          </div>
          {hasActiveFilters && (
            <p className="text-xs text-muted-foreground mt-1">
              Try adjusting your search term
            </p>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[90px]">Acc Code</TableHead>
                <TableHead className="min-w-[200px]">Product</TableHead>
                <TableHead className="min-w-[120px]">Brand</TableHead>
                <TableHead className="min-w-[120px]">Category</TableHead>
                <TableHead className="min-w-[140px]">First Order</TableHead>
                <TableHead className="min-w-[140px]">Last Order</TableHead>
                <TableHead className="text-right min-w-[100px]">Ordered</TableHead>
                <TableHead className="text-right min-w-[100px]">Issued</TableHead>
                <TableHead className="text-right min-w-[100px]">Returned</TableHead>
                <TableHead className="text-right min-w-[100px]">Net Issued</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {filteredItems.map((item) => (
                <TableRow key={item.product_id}>
                  {/* Acc Code */}
                  <TableCell className="font-mono text-sm text-muted-foreground">
                    {item.acc_code ?? "—"}
                  </TableCell>

                  <TableCell className="font-medium">
                    {item.product_name}
                  </TableCell>

                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {item.brand || "—"}
                    </Badge>
                  </TableCell>

                  <TableCell className="text-sm text-muted-foreground">
                    {item.category || "—"}
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {item.first_order_date}
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {item.last_order_date}
                  </TableCell>

                  <TableCell className="text-right font-medium tabular-nums">
                    {item.total_ordered.toFixed(2)}
                  </TableCell>

                  <TableCell className="text-right font-medium tabular-nums">
                    {item.total_issued.toFixed(2)}
                  </TableCell>

                  <TableCell className="text-right">
                    {item.total_returned > 0 ? (
                      <Badge variant="secondary" className="font-mono">
                        {item.total_returned.toFixed(2)}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">0</span>
                    )}
                  </TableCell>

                  <TableCell className="text-right font-semibold tabular-nums">
                    {item.net_issued.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}

              {/* Footer Totals Row */}
              <TableRow className="bg-muted/50 font-semibold hover:bg-muted/50">
                <TableCell colSpan={6} className="text-right">
                  TOTALS
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.ordered.toFixed(2)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.issued.toFixed(2)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.returned.toFixed(2)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {totals.net.toFixed(2)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </div>
      )}

      {filteredItems.length > 0 && (
        <div className="text-xs text-muted-foreground text-center py-2 border-t">
          💡 Tip: Select the table above and copy (Ctrl+C) to paste into Excel
        </div>
      )}
    </div>
  );
}