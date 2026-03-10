import React, { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Badge } from "@/components/ui/shadcn_components/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/shadcn_components/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";
import {
  AlertCircle,
  RefreshCw,
  Plus,
  Trash2,
  Edit2,
  Check,
  ChevronsUpDown,
  PackageSearch,
  Tag,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

export default function ProductVariantsManager() {
  const [products,          setProducts]          = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [variants,          setVariants]          = useState([]);
  const [productInfo,       setProductInfo]       = useState(null);

  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [saving,          setSaving]          = useState(false);

  // Product picker combobox
  const [comboboxOpen, setComboboxOpen] = useState(false);
  const [search,       setSearch]       = useState("");

  // Cascading filters — same logic as ProductsTable
  const [brandQ,       setBrandQ]       = useState("");
  const [categoryQ,    setCategoryQ]    = useState("");
  const [subcategoryQ, setSubcategoryQ] = useState("");
  const [brandOpen,       setBrandOpen]       = useState(false);
  const [categoryOpen,    setCategoryOpen]    = useState(false);
  const [subcategoryOpen, setSubcategoryOpen] = useState(false);

  // Inline editing state
  const [editingId, setEditingId] = useState(null);
  const [editName,  setEditName]  = useState("");
  const [editValue, setEditValue] = useState("");

  // New variant row
  const [newName,  setNewName]  = useState("");
  const [newValue, setNewValue] = useState("");

  // ── Fetch all products ────────────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    setLoadingProducts(true);
    try {
      const res = await fetch(`${BASE_URL}/get_products_with_variants.php`, {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error("Unexpected response");
      setProducts(data);
    } catch (e) {
      toast.error("Failed to load products: " + e.message);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  // ── When product selected, populate local variant state ───────────────────
  useEffect(() => {
    if (!selectedProductId) {
      setVariants([]);
      setProductInfo(null);
      return;
    }
    const product = products.find((p) => p.id === selectedProductId);
    if (!product) return;
    setProductInfo(product);
    setVariants(product.variants ?? []);
  }, [selectedProductId, products]);

  // ── Cascading dropdown computed values (mirrors ProductsTable) ────────────
  const hasBrandCategory = (brand, category) =>
    products.some((p) => p.brand === brand && p.category === category);

  const allCategories = [...new Set(products.map((p) => p.category))]
    .filter(Boolean).sort();

  const brandsForSelectedCategory = categoryQ
    ? [...new Set(products.filter((p) => p.category === categoryQ).map((p) => p.brand))]
        .filter(Boolean).sort()
    : [...new Set(products.map((p) => p.brand))].filter(Boolean).sort();

  const categoriesForSelectedBrand = brandQ
    ? [...new Set(products.filter((p) => p.brand === brandQ).map((p) => p.category))]
        .filter(Boolean).sort()
    : allCategories;

  const subcategoriesForSelection =
    categoryQ && brandQ
      ? [...new Set(
          products
            .filter((p) => p.brand === brandQ && p.category === categoryQ)
            .map((p) => p.subcategory)
        )].filter(Boolean).sort()
      : categoryQ
      ? [...new Set(
          products.filter((p) => p.category === categoryQ).map((p) => p.subcategory)
        )].filter(Boolean).sort()
      : [];

  // Products filtered by dropdowns + name search (shown in combobox)
  const filteredProducts = products.filter((p) => {
    const matchName   = !search       || p.name.toLowerCase().includes(search.toLowerCase());
    const matchBrand  = !brandQ       || p.brand       === brandQ;
    const matchCat    = !categoryQ    || p.category    === categoryQ;
    const matchSubcat = !subcategoryQ || p.subcategory === subcategoryQ;
    return matchName && matchBrand && matchCat && matchSubcat;
  });

  const hasActiveFilters = brandQ || categoryQ || subcategoryQ;

  const clearFilters = () => {
    setBrandQ("");
    setCategoryQ("");
    setSubcategoryQ("");
    setSearch("");
    setSelectedProductId(null);
  };

  const clearSelection = () => {
    setSelectedProductId(null);
    setVariants([]);
    setProductInfo(null);
    cancelEdit();
  };

  // ── Add variant ───────────────────────────────────────────────────────────
  const addVariant = async () => {
    const name  = newName.trim();
    const value = newValue.trim();
    if (!name || !value) return toast.error("Both variant name and value are required.");

    setSaving(true);
    try {
      const form = new FormData();
      form.append("product_id",    selectedProductId);
      form.append("variant_name",  name);
      form.append("variant_value", value);

      const res  = await fetch(`${BASE_URL}/add_product_variant.php`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      toast.success("Variant added");
      setNewName("");
      setNewValue("");
      await fetchProducts();
    } catch (e) {
      toast.error("Failed to add variant: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Update variant ────────────────────────────────────────────────────────
  const saveEdit = async (id) => {
    const name  = editName.trim();
    const value = editValue.trim();
    if (!name || !value) return toast.error("Both fields are required.");

    setSaving(true);
    try {
      const form = new FormData();
      form.append("id",            id);
      form.append("variant_name",  name);
      form.append("variant_value", value);

      const res  = await fetch(`${BASE_URL}/update_product_variant.php`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      toast.success("Variant updated");
      setEditingId(null);
      await fetchProducts();
    } catch (e) {
      toast.error("Failed to update variant: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  // ── Delete variant ────────────────────────────────────────────────────────
  const deleteVariant = async (id) => {
    if (!confirm("Delete this variant? This cannot be undone.")) return;

    setSaving(true);
    try {
      const form = new FormData();
      form.append("id", id);

      const res  = await fetch(`${BASE_URL}/delete_product_variant.php`, {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);

      toast.success("Variant deleted");
      await fetchProducts();
    } catch (e) {
      toast.error("Failed to delete variant: " + e.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (variant) => {
    setEditingId(variant.id);
    setEditName(variant.variant_name);
    setEditValue(variant.variant_value);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditValue("");
  };

  const selectedProduct = products.find((p) => p.id === selectedProductId);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 p-6">

      {/* HEADER */}
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">Product Variants</h1>
        <p className="text-sm text-muted-foreground">
          Assign Variants to products so they're easier to identify
        </p>
      </div>

      {/* STATS ROW */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Products",            value: products.length },
          { label: "With Variants",             value: products.filter((p) => p.variants?.length > 0).length },
          { label: "Missing Variants",          value: products.filter((p) => !p.variants?.length).length, warn: true },
          { label: "Selected Product Variants", value: variants.length },
        ].map((s) => (
          <div key={s.label} className="border rounded-lg p-4 hover:bg-accent/50 transition-colors">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Tag className="w-4 h-4" />
              <span className="text-xs font-medium uppercase">{s.label}</span>
            </div>
            <div className={cn("text-2xl font-semibold", s.warn && s.value > 0 && "text-amber-600")}>
              {loadingProducts ? "—" : s.value}
            </div>
          </div>
        ))}
      </div>

      {/* CASCADING FILTERS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">

        {/* BRAND */}
        <div className="flex gap-2">
          <Popover open={brandOpen} onOpenChange={setBrandOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="flex-1 justify-between" disabled={loadingProducts}>
                {brandQ || "Brand"}
                <ChevronsUpDown className="h-4 w-4 opacity-50" />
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
                          if (categoryQ && !hasBrandCategory(b, categoryQ)) {
                            setCategoryQ("");
                            setSubcategoryQ("");
                          } else if (subcategoryQ) {
                            const subOk = products.some(
                              (p) => p.brand === b && p.category === categoryQ && p.subcategory === subcategoryQ
                            );
                            if (!subOk) setSubcategoryQ("");
                          }
                          setBrandQ(b);
                          setBrandOpen(false);
                          setSelectedProductId(null);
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
            <Button variant="ghost" size="icon" title="Clear brand"
              onClick={() => { setBrandQ(""); setSubcategoryQ(""); setSelectedProductId(null); }}>
              <X size={16} />
            </Button>
          )}
        </div>

        {/* CATEGORY */}
        <div className="flex gap-2">
          <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="flex-1 justify-between" disabled={loadingProducts}>
                {categoryQ || "Category"}
                <ChevronsUpDown className="h-4 w-4 opacity-50" />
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
                          if (brandQ && !hasBrandCategory(brandQ, c)) setBrandQ("");
                          setCategoryQ(c);
                          setSubcategoryQ("");
                          setCategoryOpen(false);
                          setSelectedProductId(null);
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
            <Button variant="ghost" size="icon" title="Clear category"
              onClick={() => { setCategoryQ(""); setSubcategoryQ(""); setSelectedProductId(null); }}>
              <X size={16} />
            </Button>
          )}
        </div>

        {/* SUBCATEGORY */}
        <div className="flex gap-2">
          <Popover open={subcategoryOpen} onOpenChange={setSubcategoryOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="flex-1 justify-between" disabled={!categoryQ || loadingProducts}>
                {subcategoryQ || "Subcategory"}
                <ChevronsUpDown className="h-4 w-4 opacity-50" />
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
                          setSelectedProductId(null);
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
            <Button variant="ghost" size="icon" title="Clear subcategory"
              onClick={() => { setSubcategoryQ(""); setSelectedProductId(null); }}>
              <X size={16} />
            </Button>
          )}
        </div>
      </div>

      {/* PRODUCT PICKER */}
      <div className="flex flex-wrap items-center gap-3">
        <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={comboboxOpen}
              className="w-full sm:w-[420px] justify-between gap-2"
              disabled={loadingProducts}
            >
              <span className="truncate">
                {selectedProduct
                  ? `${selectedProduct.name} — ${selectedProduct.brand}`
                  : "Select a product..."}
              </span>
              {loadingProducts
                ? <RefreshCw className="h-4 w-4 opacity-50 animate-spin" />
                : <ChevronsUpDown className="h-4 w-4 opacity-50" />
              }
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[420px] p-0">
            <Command>
              <CommandInput
                placeholder="Search by name..."
                value={search}
                onValueChange={setSearch}
              />
              <CommandList>
                <CommandEmpty>No products found.</CommandEmpty>
                <CommandGroup>
                  {filteredProducts.map((product) => (
                    <CommandItem
                      key={product.id}
                      value={product.name}
                      onSelect={() => {
                        setSelectedProductId(product.id);
                        setEditingId(null);
                        setComboboxOpen(false);
                        setSearch("");
                      }}
                    >
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="truncate">{product.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground">{product.brand}</span>
                          {product.variants?.length > 0 ? (
                            <Badge variant="secondary" className="text-xs">
                              {product.variants.length} variant{product.variants.length !== 1 ? "s" : ""}
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-xs text-amber-600 border-amber-300">
                              none
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        <div className="flex items-center gap-2">
          {selectedProductId && (
            <Button variant="ghost" size="sm" onClick={clearSelection} className="gap-2 text-muted-foreground">
              <X className="h-4 w-4" /> Clear selection
            </Button>
          )}
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-2 text-muted-foreground">
              <X className="h-4 w-4" /> Clear filters
              <span className="text-xs">({filteredProducts.length} of {products.length})</span>
            </Button>
          )}
        </div>
      </div>

      {/* NO SELECTION PLACEHOLDER */}
      {!selectedProductId && !loadingProducts && (
        <div className="border rounded-lg p-12 text-center">
          <div className="flex flex-col items-center gap-3">
            <PackageSearch className="w-10 h-10 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium">No product selected</p>
              <p className="text-xs text-muted-foreground mt-1">
                Filter by brand / category above, then select a product
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT INFO BANNER */}
      {productInfo && (
        <div className="border rounded-lg p-4 bg-accent/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-semibold">{productInfo.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {productInfo.brand} · {productInfo.category} / {productInfo.subcategory}
              </p>
            </div>
            {variants.length === 0 && (
              <Badge variant="outline" className="text-amber-600 border-amber-300 gap-1">
                <AlertCircle className="w-3 h-3" /> No variants
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* VARIANTS TABLE */}
      {selectedProductId && (
        <div className="border rounded-lg overflow-hidden">
          <div className="bg-muted/50 px-6 py-3 border-b">
            <div className="grid grid-cols-12 gap-4 text-xs font-medium uppercase text-muted-foreground">
              <div className="col-span-1">#</div>
              <div className="col-span-4">Variant Name</div>
              <div className="col-span-4">Value</div>
              <div className="col-span-3 text-right">Actions</div>
            </div>
          </div>

          {loadingVariants && (
            <div className="p-12 text-center">
              <div className="flex flex-col items-center gap-3">
                <RefreshCw className="w-6 h-6 text-muted-foreground animate-spin" />
                <span className="text-sm text-muted-foreground">Loading variants...</span>
              </div>
            </div>
          )}

          {!loadingVariants && variants.length === 0 && (
            <div className="p-12 text-center">
              <div className="flex flex-col items-center gap-3">
                <Tag className="w-10 h-10 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">No variants yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Add your first variant below to get started</p>
                </div>
              </div>
            </div>
          )}

          {!loadingVariants && variants.map((v, idx) => (
            <div key={v.id} className="px-6 py-4 hover:bg-muted/50 transition-colors border-b last:border-b-0">
              {editingId === v.id ? (
                <div className="grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-1 text-xs text-muted-foreground">{idx + 1}</div>
                  <div className="col-span-4">
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)}
                      placeholder="e.g. Current Rating" disabled={saving} />
                  </div>
                  <div className="col-span-4">
                    <Input value={editValue} onChange={(e) => setEditValue(e.target.value)}
                      placeholder="e.g. 16A" disabled={saving} />
                  </div>
                  <div className="col-span-3 flex items-center justify-end gap-2">
                    <Button size="sm" onClick={() => saveEdit(v.id)} disabled={saving} className="gap-1">
                      {saving ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                      Save
                    </Button>
                    <Button size="sm" variant="outline" onClick={cancelEdit} disabled={saving}>Cancel</Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-12 gap-4 items-center">
                  <div className="col-span-1 text-xs text-muted-foreground">{idx + 1}</div>
                  <div className="col-span-4">
                    <span className="text-sm font-medium">{v.variant_name}</span>
                  </div>
                  <div className="col-span-4">
                    <Badge variant="secondary" className="font-mono text-sm">{v.variant_value}</Badge>
                  </div>
                  <div className="col-span-3 flex items-center justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => startEdit(v)} disabled={saving} className="gap-1">
                      <Edit2 className="h-3 w-3" /> Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => deleteVariant(v.id)} disabled={saving}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200">
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ADD NEW VARIANT */}
      {selectedProductId && (
        <div className="border rounded-lg p-4 space-y-3">
          <p className="text-sm font-medium">Add New Variant</p>
          <div className="flex flex-wrap items-center gap-3">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Variant name (e.g. Current Rating)"
              className="w-full sm:w-[260px]"
              disabled={saving}
              onKeyDown={(e) => e.key === "Enter" && addVariant()}
            />
            <Input
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder="Value (e.g. 16A)"
              className="w-full sm:w-[200px]"
              disabled={saving}
              onKeyDown={(e) => e.key === "Enter" && addVariant()}
            />
            <Button onClick={addVariant} disabled={saving || !newName.trim() || !newValue.trim()} className="gap-2">
              {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Add Variant
            </Button>
          </div>
        </div>
      )}

    </div>
  );
}