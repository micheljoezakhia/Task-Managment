import React, { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../shadcn_components/dialog";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "../shadcn_components/command";
import { Loader2, Search, RefreshCw } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

/* ------------------ BRAND WHITELIST (case-insensitive) ------------------ */
const ALLOWED_BRANDS = [
  "VICTRON",
  "BYD",
  "FRONIUS",  
  "FRONUIS",  
  "GOODWE",
  "VEICHI",
  "SPRSUN",
  "OCHSNER",
  "ELUM",
  "DEIF",
  "EPEVER",
];

function norm(val) {
  return String(val || "").trim().toUpperCase();
}
function isAllowedBrand(brand) {
  const b = norm(brand);
  return b && ALLOWED_BRANDS.includes(b);
}
/* ----------------------------------------------------------------------- */

export default function AttachProduct({ open, onOpenChange, taskId, defaultFilters, onAttached }) {
  const { authHeaders } = useAuth();

  const [loading, setLoading] = useState(false);
  const [saving, setSaving]   = useState(false);
  const [error, setError]     = useState("");
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");

  // selection
  const [selected, setSelected] = useState(null); // { id, name, ... }
  const [serial, setSerial] = useState("");

  // server-side filters (brand is constrained to whitelist)
  const [brand, setBrand] = useState(
    isAllowedBrand(defaultFilters?.brand) ? defaultFilters.brand : ""
  );
  const [category, setCategory] = useState(defaultFilters?.category || "");
  const [subcategory, setSubcategory] = useState(defaultFilters?.subcategory || "");

  // Fetch products from backend via POST (unchanged), then filter by whitelist
  async function fetchProducts({ brand, category, subcategory }) {
    try {
      setLoading(true);
      setError("");
      const fd = new FormData();

      // Only send "brand" to server if it is allowed (otherwise we fetch wider then filter client-side)
      if (isAllowedBrand(brand)) fd.append("brand", brand);
      if (category) fd.append("category", category);
      if (subcategory) fd.append("subcategory", subcategory);

      const res = await fetch(`${BASE_URL}/get_products.php`, {
        method: "POST",
        headers: {
          ...authHeaders,
          // NOTE: don't set Content-Type with FormData
        },
        body: fd,
      });
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error("Unexpected response");

      // Client-side filter to allowed brands
      const filteredToAllowed = data.filter((p) => isAllowedBrand(p.brand));
      setProducts(filteredToAllowed);
    } catch (e) {
      console.error(e);
      setError(e.message || "Failed to load products");
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }

  // initial fetch and whenever filters change
  useEffect(() => {
    if (!open) return;
    fetchProducts({ brand, category, subcategory });
    // reset selections on open
    setSelected(null);
    setSerial("");
    setQ("");
  }, [open, brand, category, subcategory]);

  // derive unique filter option lists from current results (only allowed brands are present anyway)
  const brands = useMemo(
    () =>
      Array.from(
        new Set(
          products
            .map((p) => p.brand)
            .filter(Boolean)
        )
      ).sort((a, b) => String(a).localeCompare(String(b))),
    [products]
  );
  const categories = useMemo(
    () =>
      Array.from(new Set(products.map((p) => p.category).filter(Boolean))).sort((a, b) =>
        String(a).localeCompare(String(b)
      )),
    [products]
  );
  const subcategories = useMemo(
    () =>
      Array.from(new Set(products.map((p) => p.subcategory).filter(Boolean))).sort((a, b) =>
        String(a).localeCompare(String(b)
      )),
    [products]
  );

  // client-side search over name and acc_code
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return products;
    return products.filter(
      (p) =>
        (p.name && p.name.toLowerCase().includes(term)) ||
        (p.acc_code && String(p.acc_code).toLowerCase().includes(term))
    );
  }, [products, q]);

  // guard brand setter to only accept whitelisted values
  function handleBrandChange(e) {
    const next = e.target.value;
    setBrand(isAllowedBrand(next) ? next : "");
  }

  function clearFilters() {
    setBrand("");
    setCategory("");
    setSubcategory("");
  }

  const canAttach = Boolean(taskId && selected && serial.trim().length > 0);

  // Save directly to PHP endpoint (unchanged)
  async function handleAttach() {
    if (!canAttach) return;
    try {
      setSaving(true);
      const fd = new FormData();
      fd.append("action", "attach");
      fd.append("task_id", String(taskId));
      if (selected?.id) fd.append("product_id", String(selected.id));
      fd.append("serial", serial.trim());

      const res = await fetch(`${BASE_URL}/task_product_link.php`, {
        method: "POST",
        headers: { ...authHeaders },
        body: fd,
      });
      const data = await res.json();
      if (!data?.success) throw new Error(data?.error || "Attach failed");

      onAttached?.(data.item);
      onOpenChange(false);
    } catch (e) {
      toast.error(e.message || "Failed to attach");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Attach product &amp; serial</DialogTitle>
        </DialogHeader>

        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label className="text-xs font-medium">Brand</label>
            <select
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              value={brand}
              onChange={handleBrandChange}
            >
              <option value="">All</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Category</label>
            <select
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Subcategory</label>
            <select
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              value={subcategory}
              onChange={(e) => setSubcategory(e.target.value)}
            >
              <option value="">All</option>
              {subcategories.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Search */}
        <div className="mt-3">
          <div className="relative">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Search by name or code (acc_code)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        {/* Results */}
        <div className="mt-3 max-h-56 overflow-auto rounded-md border">
          <Command>
            <CommandInput placeholder="Type to filter in list…" value={q} onValueChange={setQ} />
            <CommandList>
              {loading && (
                <div className="p-3 text-sm text-muted-foreground">
                  <Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Loading products…
                </div>
              )}
              {error && !loading && <div className="p-3 text-sm text-red-600">{error}</div>}
              {!loading && !error && (
                <>
                  <CommandEmpty>No products found</CommandEmpty>
                  <CommandGroup>
                    {filtered.map((p) => (
                      <CommandItem
                        key={p.id}
                        value={`${p.name} ${p.acc_code ?? ""}`}
                        onSelect={() => setSelected(p)}
                      >
                        <div className="flex flex-col">
                          <span className="font-medium">{p.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {p.brand || "—"} · {p.category || "—"}
                            {p.subcategory ? ` / ${p.subcategory}` : ""}
                            {p.acc_code ? ` · Code: ${p.acc_code}` : ""}
                          </span>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </>
              )}
            </CommandList>
          </Command>
        </div>

        {/* Serial input (after product selection) */}
        {selected && (
          <div className="mt-3 space-y-1">
            <label className="text-xs font-medium">Serial number</label>
            <Input
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              placeholder="Type or scan the serial number"
              onKeyDown={(e) => {
                if (e.key === "Enter" && canAttach && !saving) handleAttach();
              }}
            />
            <div className="text-xs text-muted-foreground">
              Selected: <span className="font-medium">{selected.name}</span>
            </div>
          </div>
        )}

        <div className="mt-3 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-2">
            <RefreshCw className="h-4 w-4" /> Reset filters
          </Button>
          <div className="text-xs text-muted-foreground">{filtered.length} result(s)</div>
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleAttach} disabled={!canAttach || saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Attach
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
