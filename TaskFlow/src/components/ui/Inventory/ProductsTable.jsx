import React, { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/shadcn_components/input";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import { 
  Plus, 
  RefreshCcw, 
  X, 
  Search, 
  Package,
  AlertTriangle 
} from "lucide-react";
import { useInventoryCart } from "./InventoryCartContext";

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
import AddToCartDialog from "./AddToCartDialog";
import EditAccCodeDialog from "./EditAccCodeDialog";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

async function formPost(url, bodyObj = {}) {
  const form = new URLSearchParams();
  Object.entries(bodyObj).forEach(([k, v]) => form.append(k, v ?? ""));
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    credentials: "include",
    body: form.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed: ${res.status}`);
  return data;
}

export default function ProductsTable({ onOpenCart, selectedProject }) {
  const cart = useInventoryCart();
  const { teamIds } = useAuth();
  const canEditAccCode = teamIds.some(id => String(id) === "5");
  // Filters
  const [nameQ, setNameQ] = useState("");
  const [brandQ, setBrandQ] = useState("");
  const [categoryQ, setCategoryQ] = useState("");
  const [subcategoryQ, setSubcategoryQ] = useState("");

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [raw, setRaw] = useState([]);
  const [error, setError] = useState("");

  const [projectError, setProjectError] = useState("");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState(null);

  // Popover open states
  const [brandOpen, setBrandOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [subcategoryOpen, setSubcategoryOpen] = useState(false);

  const lastUrl = useRef(`${BASE_URL}/get_products.php`);
  
  const [accDialogOpen, setAccDialogOpen] = useState(false);
  const [accProduct, setAccProduct] = useState(null);

  const openAccDialog = (product) => {
  setAccProduct(product);
  setAccDialogOpen(true);
};

async function fetchProducts() {
  setLoading(true);
  setError("");
  try {
    // ✅ Always fetch ALL products so dropdown logic works both directions
    const data = await formPost(`${BASE_URL}/get_products.php`, {});

    const list = Array.isArray(data) ? data : [];
    setRaw(list);
  } catch (e) {
    console.error(e);
    setRaw([]);
    setRows([]);
    setError(e.message || "Failed to load products.");
  } finally {
    setLoading(false);
  }
}


  useEffect(() => {
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

// Apply client-side filters
useEffect(() => {
  const qName = nameQ.trim().toLowerCase();

  const filtered = raw.filter((p) => {
    // ✅ ENHANCED: Search in name, acc_code, AND search_aliases
    let matchesSearch = false;
    
    if (!qName) {
      matchesSearch = true; // No search query = show all
    } else {
      // Check name
      if (p.name.toLowerCase().includes(qName)) {
        matchesSearch = true;
      }
      
      // Check acc_code
      if (p.acc_code && p.acc_code.toString().includes(qName)) {
        matchesSearch = true;
      }
      
      // ✅ Check search_aliases (JSON array)
      if (p.search_aliases) {
        try {
          const aliases = JSON.parse(p.search_aliases);
          if (Array.isArray(aliases)) {
            // Check if any alias contains the search term
            const foundInAlias = aliases.some(alias => 
              alias.toLowerCase().includes(qName)
            );
            if (foundInAlias) {
              matchesSearch = true;
            }
          }
        } catch (e) {
          // If JSON parsing fails, treat as string and search directly
          if (p.search_aliases.toLowerCase().includes(qName)) {
            matchesSearch = true;
          }
        }
      }
    }

    return (
      matchesSearch &&
      (!brandQ || p.brand === brandQ) &&
      (!categoryQ || p.category === categoryQ) &&
      (!subcategoryQ || p.subcategory === subcategoryQ)
    );
  });

  setRows(filtered);
}, [nameQ, brandQ, categoryQ, subcategoryQ, raw]);

  // Clear filters
  const clearFilters = () => {
    setNameQ("");
    setBrandQ("");
    setCategoryQ("");
    setSubcategoryQ("");
  };

  // Add to cart
const handleAdd = (p) => {
  if (!selectedProject) {
    setProjectError(
      "Select a project at the top before adding items to cart."
    );
    setTimeout(() => setProjectError(""), 3500);
    return;
  }

  setActiveProduct(p);
  setAddDialogOpen(true);
};

  // Unique values for dropdowns
  // Helpers
const hasBrandCategory = (brand, category) =>
  raw.some((p) => p.brand === brand && p.category === category);

// ✅ Categories are always available
const allCategories = Array.from(new Set(raw.map((p) => p.category)))
  .filter(Boolean)
  .sort();

// ✅ Brands list depends on selected category (if any)
const brandsForSelectedCategory = categoryQ
  ? Array.from(
      new Set(raw.filter((p) => p.category === categoryQ).map((p) => p.brand))
    )
      .filter(Boolean)
      .sort()
  : Array.from(new Set(raw.map((p) => p.brand))).filter(Boolean).sort();

// ✅ Categories list depends on selected brand (if any) — keep your current behavior
const categoriesForSelectedBrand = brandQ
  ? Array.from(
      new Set(raw.filter((p) => p.brand === brandQ).map((p) => p.category))
    )
      .filter(Boolean)
      .sort()
  : allCategories;

// ✅ Subcategories: best UX
// - if brand+category → for that exact combo
// - else if only category → across all brands for that category
const subcategoriesForSelection =
  categoryQ && brandQ
    ? Array.from(
        new Set(
          raw
            .filter((p) => p.brand === brandQ && p.category === categoryQ)
            .map((p) => p.subcategory)
        )
      )
        .filter(Boolean)
        .sort()
    : categoryQ
    ? Array.from(
        new Set(
          raw
            .filter((p) => p.category === categoryQ)
            .map((p) => p.subcategory)
        )
      )
        .filter(Boolean)
        .sort()
    : [];


  const hasActiveFilters = nameQ || brandQ || categoryQ || subcategoryQ;

  return (
    <div className="space-y-4">
      {/* CONTROLS */}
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
            Showing {rows.length} of {raw.length} products
          </span>
        )}
      </div>

      {/* FILTERS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {/* NAME SEARCH */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or Accounting Code..."
            value={nameQ}
            onChange={(e) => setNameQ(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* BRAND DROPDOWN */}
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
                    {brandsForSelectedCategory.map((b) => (
                      <CommandItem
                        key={b}
onSelect={() => {
  // User picked a brand.
  // Keep category if it exists for this brand, otherwise clear it.
  const nextBrand = b;

  if (categoryQ && !hasBrandCategory(nextBrand, categoryQ)) {
    setCategoryQ("");
    setSubcategoryQ("");
  } else {
    // Category stays, but subcategory might no longer match
    if (subcategoryQ) {
      const subOk = raw.some(
        (p) =>
          p.brand === nextBrand &&
          p.category === categoryQ &&
          p.subcategory === subcategoryQ
      );
      if (!subOk) setSubcategoryQ("");
    }
  }

  setBrandQ(nextBrand);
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
                setSubcategoryQ("");
              }}
              title="Clear brand"
            >
              <X size={16} />
            </Button>
          )}
        </div>

        {/* CATEGORY DROPDOWN */}
        <div className="flex gap-2">
          <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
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
                    {categoriesForSelectedBrand.map((c) => (
                      <CommandItem
                        key={c}
onSelect={() => {
  const nextCategory = c;

  // If a brand is selected but doesn't have this category, clear brand.
  if (brandQ && !hasBrandCategory(brandQ, nextCategory)) {
    setBrandQ("");
  }

  setCategoryQ(nextCategory);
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

        {/* SUBCATEGORY DROPDOWN */}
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
                    {subcategoriesForSelection.map((s) => (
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

      {/* ERRORS */}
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

      {projectError && (
        <div className="border border-amber-500/50 rounded-lg p-4 bg-amber-50">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5" />
            <p className="text-sm font-medium text-amber-900">{projectError}</p>
          </div>
        </div>
      )}

      {/* TABLE */}
      <div className="border rounded-lg overflow-hidden">
        <div className="overflow-x-auto max-h-[60vh] md:max-h-[70vh]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">#</TableHead>
                <TableHead className="w-[100px]">Acc Code</TableHead>
                <TableHead>Product Name</TableHead>
                <TableHead className="text-right w-[100px]">Quantity</TableHead>
                <TableHead className="text-right w-[110px]">Provisional</TableHead>
                <TableHead className="text-right w-[100px]">Action</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <RefreshCcw className="w-6 h-6 text-muted-foreground animate-spin" />
                      <span className="text-sm text-muted-foreground">
                        Loading products...
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!loading && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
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
                rows.map((p, idx) => (
                    <TableRow
                      key={p.id}
                      className={`hover:bg-muted/50 ${canEditAccCode ? "cursor-pointer" : ""}`}
                      onClick={() => {
                        if (canEditAccCode) openAccDialog(p);
                      }}
                    >  
                    <TableCell className="text-muted-foreground">
                      {idx + 1}
                    </TableCell>

                    <TableCell className="font-medium tabular-nums">
                      {p.acc_code ?? "-"}
                    </TableCell>

                    <TableCell className="whitespace-normal break-words">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{p.name}</span>

                        {p.brand && (
                          <span className="text-xs px-2 py-0.5 rounded-full border bg-muted text-muted-foreground">
                            {p.brand}
                          </span>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className="text-right font-medium tabular-nums">
                      {Number(p.quantity).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {Number(p.provisional).toLocaleString()}
                    </TableCell>

                    <TableCell className="text-right">
                    <Button
                      size="sm"
                      className="gap-2"
                      onClick={(e) => {
                        e.stopPropagation(); // ⛔ don't open acc dialog
                        handleAdd(p);
                      }}
                    >
                      <Plus size={16} />
                      Add
                    </Button>
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </div>
      </div>
<AddToCartDialog
  open={addDialogOpen}
  onOpenChange={(open) => {
    setAddDialogOpen(open);
    if (!open) setActiveProduct(null);
  }}
  product={activeProduct}
  initialQty={1}
  onConfirm={(qty, notes = "") => {
    cart.add(activeProduct, qty, notes);
  }}
/>

<EditAccCodeDialog
  open={accDialogOpen}
  onOpenChange={(open) => {
    setAccDialogOpen(open);
    if (!open) setAccProduct(null);
  }}
  product={accProduct}
  onSaved={(id, newAcc) => {
    // update both raw + filtered rows instantly
    setRaw((prev) =>
      prev.map((p) => (p.id === id ? { ...p, acc_code: newAcc } : p))
    );
    setRows((prev) =>
      prev.map((p) => (p.id === id ? { ...p, acc_code: newAcc } : p))
    );
  }}
/>

    </div>
  );
}