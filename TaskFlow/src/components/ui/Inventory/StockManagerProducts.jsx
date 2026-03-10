import React, { useEffect, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/shadcn_components/badge";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/shadcn_components/table";
import { AlertTriangle, RefreshCcw, X, Search, Filter, TrendingDown, Package, AlertCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/shadcn_components/popover";
import ProductLedgerDrawer from "./ProductLedgerDrawer";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

async function formPost(url, bodyObj = {}, headers = {}) {
  const form = new URLSearchParams();
  Object.entries(bodyObj).forEach(([k, v]) => form.append(k, v ?? ""));
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      ...headers,
    },
    credentials: "include",
    body: form.toString(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed: ${res.status}`);
  }
  return data;
}

export default function StockManagerProducts() {
  const { authHeaders } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Raw + filtered rows
  const [raw, setRaw] = useState([]);
  const lastUrl = useRef(`${BASE_URL}/get_products.php`);

  // Stock manager filter
  const [filter, setFilter] = useState("ALL"); 

  // UI filters
  const [nameQ, setNameQ] = useState("");
  const [brandQ, setBrandQ] = useState("");
  const [categoryQ, setCategoryQ] = useState("");
  const [subcategoryQ, setSubcategoryQ] = useState("");

  // Popover open states
  const [brandOpen, setBrandOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [subcategoryOpen, setSubcategoryOpen] = useState(false);
  
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [ledgerOpen, setLedgerOpen] = useState(false);

  // Fetch products
  async function fetchProducts() {
    setLoading(true);
    setError("");

    try {
      const payload = {
        brand: brandQ.trim(),
        category: categoryQ.trim(),
        subcategory: subcategoryQ.trim(),
      };

      const data = await formPost(`${BASE_URL}/get_products.php`, payload, authHeaders);
      const list = Array.isArray(data) ? data : data.products || [];
      setRaw(list);
    } catch (e) {
      console.error(e);
      setRaw([]);
      setError(e.message || "Failed to load products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const uniqueBrands = useMemo(
    () => Array.from(new Set(raw.map((p) => p.brand))).filter(Boolean).sort(),
    [raw]
  );

  const uniqueCategories = useMemo(() => {
    if (!brandQ) return [];
    return Array.from(
      new Set(raw.filter((p) => p.brand === brandQ).map((p) => p.category))
    )
      .filter(Boolean)
      .sort();
  }, [raw, brandQ]);

  const uniqueSubcategories = useMemo(() => {
    if (!brandQ || !categoryQ) return [];
    return Array.from(
      new Set(
        raw
          .filter((p) => p.brand === brandQ && p.category === categoryQ)
          .map((p) => p.subcategory)
      )
    )
      .filter(Boolean)
      .sort();
  }, [raw, brandQ, categoryQ]);

  // Client-side filters
  const rows = useMemo(() => {
    const qName = nameQ.trim().toLowerCase();

    let out = raw.filter((p) => {
      const nameOk = !qName || String(p.name || "").toLowerCase().includes(qName);
      const brandOk = !brandQ || p.brand === brandQ;
      const categoryOk = !categoryQ || p.category === categoryQ;
      const subcategoryOk = !subcategoryQ || p.subcategory === subcategoryQ;

      return nameOk && brandOk && categoryOk && subcategoryOk;
    });

    if (filter === "MISMATCH") {
      out = out.filter((p) => Number(p.quantity) !== Number(p.provisional));
    }

    if (filter === "NEGATIVE_P") {
      out = out.filter((p) => Number(p.provisional) < 0);
    }

    if (filter === "OUT_OF_STOCK") {
      out = out.filter((p) => Number(p.quantity) === 0);
    }

    return out;
  }, [raw, nameQ, brandQ, categoryQ, subcategoryQ, filter]);

  // Counts
  const mismatchCount = useMemo(
    () => raw.filter((p) => Number(p.quantity) !== Number(p.provisional)).length,
    [raw]
  );
  const negativePCount = useMemo(
    () => raw.filter((p) => Number(p.provisional) < 0).length,
    [raw]
  );
  const outOfStockCount = useMemo(
    () => raw.filter((p) => Number(p.quantity) === 0).length,
    [raw]
  );

  // Clear filters
  const clearFilters = () => {
    setNameQ("");
    setBrandQ("");
    setCategoryQ("");
    setSubcategoryQ("");
    setFilter("ALL");
  };

  const hasActiveFilters = nameQ || brandQ || categoryQ || subcategoryQ || filter !== "ALL";

 return (
  <>
    <div className="space-y-6 p-6">
      {/* HEADER */}
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Stock Manager</h1>
        <p className="text-sm text-muted-foreground">
          Inventory health and reservations overview
        </p>
      </div>

      {/* METRICS DASHBOARD */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border rounded-lg p-4 hover:bg-accent/50 transition-colors cursor-pointer">
          <div className="flex items-center gap-2 text-muted-foreground mb-2">
            <Package className="w-4 h-4" />
            <span className="text-xs font-medium uppercase">Total Products</span>
          </div>
          <div className="text-2xl font-semibold">{raw.length.toLocaleString()}</div>
        </div>

        <div
          className="border rounded-lg p-4 hover:bg-accent/50 transition-colors cursor-pointer"
          onClick={() => setFilter("MISMATCH")}
        >
          <div className="flex items-center gap-2 text-amber-600 mb-2">
            <AlertTriangle className="w-4 h-4" />
            <span className="text-xs font-medium uppercase">Mismatches</span>
          </div>
          <div className="text-2xl font-semibold">{mismatchCount.toLocaleString()}</div>
        </div>

        <div
          className="border rounded-lg p-4 hover:bg-accent/50 transition-colors cursor-pointer"
          onClick={() => setFilter("NEGATIVE_P")}
        >
          <div className="flex items-center gap-2 text-red-600 mb-2">
            <TrendingDown className="w-4 h-4" />
            <span className="text-xs font-medium uppercase">Negative Available</span>
          </div>
          <div className="text-2xl font-semibold">{negativePCount.toLocaleString()}</div>
        </div>

        <div
          className="border rounded-lg p-4 hover:bg-accent/50 transition-colors cursor-pointer"
          onClick={() => setFilter("OUT_OF_STOCK")}
        >
          <div className="flex items-center gap-2 text-muted-foreground mb-2">
            <AlertCircle className="w-4 h-4" />
            <span className="text-xs font-medium uppercase">Out of Stock</span>
          </div>
          <div className="text-2xl font-semibold">{outOfStockCount.toLocaleString()}</div>
        </div>
      </div>

      {/* CONTROLS */}
      <div className="space-y-4">
        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={fetchProducts}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCcw size={16} className={loading ? "animate-spin" : ""} />
            Reload
          </Button>

          <Button
            variant="outline"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            className="gap-2"
          >
            <X size={16} />
            Clear Filters
          </Button>

          {hasActiveFilters && (
            <span className="ml-auto text-sm text-muted-foreground">
              {rows.length} of {raw.length} products
            </span>
          )}
        </div>

        {/* Search and filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search products..."
              value={nameQ}
              onChange={(e) => setNameQ(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* BRAND */}
          <div className="flex gap-2">
            <Popover open={brandOpen} onOpenChange={setBrandOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" className="flex-1 justify-between">
                  {brandQ || "Brand"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[250px] p-0">
                <Command>
                  <CommandInput placeholder="Search brand..." />
                  <CommandList>
                    <CommandEmpty>No brand found.</CommandEmpty>
                    <CommandGroup>
                      {uniqueBrands.map((b) => (
                        <CommandItem
                          key={b}
                          onSelect={() => {
                            setBrandQ(b);
                            setCategoryQ("");
                            setSubcategoryQ("");
                            setBrandOpen(false);
                          }}
                        >
                          {b}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {brandQ && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setBrandQ("");
                  setCategoryQ("");
                  setSubcategoryQ("");
                }}
                title="Clear brand"
              >
                <X size={16} />
              </Button>
            )}
          </div>

          {/* CATEGORY */}
          <div className="flex gap-2">
            <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!brandQ}
                  className="flex-1 justify-between"
                >
                  {categoryQ || "Category"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[250px] p-0">
                <Command>
                  <CommandInput placeholder="Search category..." />
                  <CommandList>
                    <CommandEmpty>No category found.</CommandEmpty>
                    <CommandGroup>
                      {uniqueCategories.map((c) => (
                        <CommandItem
                          key={c}
                          onSelect={() => {
                            setCategoryQ(c);
                            setSubcategoryQ("");
                            setCategoryOpen(false);
                          }}
                        >
                          {c}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {categoryQ && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  setCategoryQ("");
                  setSubcategoryQ("");
                }}
                title="Clear category"
              >
                <X size={16} />
              </Button>
            )}
          </div>

          {/* SUBCATEGORY */}
          <div className="flex gap-2">
            <Popover open={subcategoryOpen} onOpenChange={setSubcategoryOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  disabled={!categoryQ}
                  className="flex-1 justify-between"
                >
                  {subcategoryQ || "Subcategory"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[250px] p-0">
                <Command>
                  <CommandInput placeholder="Search subcategory..." />
                  <CommandList>
                    <CommandEmpty>No subcategory found.</CommandEmpty>
                    <CommandGroup>
                      {uniqueSubcategories.map((s) => (
                        <CommandItem
                          key={s}
                          onSelect={() => {
                            setSubcategoryQ(s);
                            setSubcategoryOpen(false);
                          }}
                        >
                          {s}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>

            {subcategoryQ && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSubcategoryQ("")}
                title="Clear subcategory"
              >
                <X size={16} />
              </Button>
            )}
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-2">
          <Button
            variant={filter === "ALL" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("ALL")}
          >
            All Products
            <span className="ml-2 text-xs opacity-70">{raw.length}</span>
          </Button>

          <Button
            variant={filter === "MISMATCH" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("MISMATCH")}
            className="gap-2"
          >
            <AlertTriangle size={14} />
            Mismatch
            <span className="ml-1 text-xs opacity-70">{mismatchCount}</span>
          </Button>

          <Button
            variant={filter === "NEGATIVE_P" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("NEGATIVE_P")}
            className="gap-2"
          >
            <TrendingDown size={14} />
            Negative
            <span className="ml-1 text-xs opacity-70">{negativePCount}</span>
          </Button>

          <Button
            variant={filter === "OUT_OF_STOCK" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("OUT_OF_STOCK")}
            className="gap-2"
          >
            <AlertCircle size={14} />
            Out of Stock
            <span className="ml-1 text-xs opacity-70">{outOfStockCount}</span>
          </Button>
        </div>
      </div>

      {/* ERROR */}
      {error && (
        <div className="border border-destructive/50 rounded-lg p-4 bg-destructive/10">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-medium text-destructive">{error}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Endpoint: {lastUrl.current}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TABLE */}
      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto max-h-[60vh] md:max-h-[70vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[280px]">Product</TableHead>
                <TableHead className="min-w-[140px]">Brand</TableHead>
                <TableHead className="min-w-[140px]">Category</TableHead>
                <TableHead className="min-w-[140px]">Subcategory</TableHead>
                <TableHead className="text-right w-[100px]">Quantity</TableHead>
                <TableHead className="text-right w-[100px]">Provisional</TableHead>
                <TableHead className="text-right w-[120px]">Delta</TableHead>
                <TableHead className="w-[120px]">Status</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                      <span className="text-sm text-muted-foreground">
                        Loading inventory...
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!loading && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <Package className="w-10 h-10 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">No products found</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Try adjusting your filters
                        </p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!loading &&
                rows.map((p) => {
                  const q = Number(p.quantity);
                  const pr = Number(p.provisional);
                  const delta = q - pr;

                  const status =
                    delta === 0
                      ? { label: "Normal", variant: "secondary" }
                      : delta > 0
                      ? { label: "Reserved", variant: "outline" }
                      : { label: "Critical", variant: "destructive" };

                  return (
                    <TableRow
                      key={p.id}
                      onClick={() => {
                        setSelectedProduct(p);
                        setLedgerOpen(true);
                      }}
                      className="cursor-pointer hover:bg-muted/50"
                    >
                      <TableCell className="font-medium whitespace-normal break-words max-w-[340px]">
                        {p.name}
                      </TableCell>
                      <TableCell className="truncate max-w-[160px]">
                        {p.brand}
                      </TableCell>
                      <TableCell className="truncate max-w-[160px]">
                        {p.category}
                      </TableCell>
                      <TableCell className="truncate max-w-[160px]">
                        {p.subcategory}
                      </TableCell>

                      <TableCell className="text-right font-medium tabular-nums">
                        {q.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {pr.toLocaleString()}
                      </TableCell>

                      <TableCell
                        className={`text-right font-semibold tabular-nums ${
                          delta < 0
                            ? "text-red-600"
                            : delta > 0
                            ? "text-amber-600"
                            : "text-muted-foreground"
                        }`}
                      >
                        {delta > 0 ? "+" : ""}
                        {delta.toLocaleString()}
                      </TableCell>

                      <TableCell>
                        <Badge variant={status.variant} className="font-medium">
                          {status.label}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>

    <ProductLedgerDrawer
      open={ledgerOpen}
      product={selectedProduct}
      onClose={() => setLedgerOpen(false)}
      authHeaders={authHeaders}
    />
  </>
);
}