import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Badge } from "@/components/ui/shadcn_components/badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import { Button } from "@/components/ui/shadcn_components/button";
import { Filter, User, X, RefreshCw, AlertCircle, Grid, List } from "lucide-react";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
} from "@/components/ui/shadcn_components/table";
import DistributionCard from "@/components/ui/Distributions/DistributionCard";
import DistributionRow from "@/components/ui/Distributions/DistributionRow";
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
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function DistributionsList({ refreshKey }) {
  const { userId } = useAuth();
  const [distributions, setDistributions] = useState([]);
  const [customers,     setCustomers]     = useState([]);
  const [products,      setProducts]      = useState([]);
  const [filters,       setFilters]       = useState({ customer_id: "", status: "" });
  const [loading,       setLoading]       = useState(false);

  /* ── View mode — persisted to localStorage ── */
  const [viewMode, setViewMode] = useState(
    () => localStorage.getItem("distributions.viewMode") || "grid"
  );

  /* Lazy render: only mount each view once it has been activated */
  const [hasShownGrid, setHasShownGrid] = useState(viewMode === "grid");
  const [hasShownList, setHasShownList] = useState(viewMode === "list");

  useEffect(() => {
    localStorage.setItem("distributions.viewMode", viewMode);
    if (viewMode === "grid") setHasShownGrid(true);
    if (viewMode === "list") setHasShownList(true);
  }, [viewMode]);

  /* ─────────────────────────────────────────
     FETCH CUSTOMERS & PRODUCTS (ONCE)
  ───────────────────────────────────────── */
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        const res  = await fetch(`${BASE_URL}/get_customers.php`);
        const data = await res.json();
        if (Array.isArray(data)) setCustomers(data);
      } catch (err) {
        console.error("Failed to fetch customers", err);
      }
    };

    const fetchProducts = async () => {
      try {
        const res  = await fetch(`${BASE_URL}/get_products.php`);
        const data = await res.json();
        if (Array.isArray(data)) setProducts(data);
      } catch (err) {
        console.error("Failed to fetch products", err);
      }
    };

    fetchCustomers();
    fetchProducts();
  }, []);

  /* ─────────────────────────────────────────
     FETCH DISTRIBUTIONS
  ───────────────────────────────────────── */
  const fetchDistributions = useCallback(async () => {
    setLoading(true);
    try {
      const url = new URL(`${BASE_URL}/get_distributions.php`);
      if (filters.customer_id) url.searchParams.set("customer_id", filters.customer_id);
      if (filters.status)      url.searchParams.set("status",      filters.status);

      const res  = await fetch(url);
      const data = await res.json();

      if (data.success) {
        const sorted = [...(data.distributions || [])].sort(
          (a, b) => new Date(b.order_date) - new Date(a.order_date)
        );
        setDistributions(sorted);
      } else {
        console.error(data.message || "Failed to fetch distributions");
      }
    } catch (err) {
      console.error("Failed to fetch distributions", err);
    } finally {
      setLoading(false);
    }
  }, [filters.customer_id, filters.status]);

  useEffect(() => {
    fetchDistributions();
  }, [fetchDistributions, refreshKey]);

  /* ─────────────────────────────────────────
     HELPERS
  ───────────────────────────────────────── */
  const handleFilterChange = (field, value) =>
    setFilters((prev) => ({ ...prev, [field]: value }));

  const clearFilters = () => setFilters({ customer_id: "", status: "" });

  const handleDeleteDistribution = useCallback(async (id) => {
    try {
      const res = await fetch(`${BASE_URL}/edit_distributions.php`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ action: "force_delete", id }),
      });
      const data = await res.json();

      if (data.success) {
        toast.success("Distribution deleted");
        setDistributions((prev) => prev.filter((d) => d.id !== id));
      } else {
        toast.error(data.message || "Failed to delete distribution.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error deleting distribution.");
    }
  }, []);

  const updateStatus = useCallback(async (dist, newStatus) => {
    try {
      const res = await fetch(`${BASE_URL}/edit_distributions.php`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          action:       "edit",
          id:           dist.id,
          customer_id:  dist.customer_id,
          order_date:   dist.order_date,
          status:       newStatus,
          description:  dist.description,
          total_amount: dist.total_amount,
        }),
      });

      const data = await res.json();
      if (!data.success) {
        toast.error(data.message || "Failed to update status");
        return;
      }

      toast.success("Status updated");
      fetchDistributions();
    } catch (err) {
      console.error(err);
      toast.error("Error updating status");
    }
  }, [fetchDistributions]);

  const hasActiveFilters = useMemo(
    () => Boolean(filters.customer_id || filters.status),
    [filters.customer_id, filters.status]
  );

  const selectedCustomerName =
    filters.customer_id &&
    customers.find((c) => c.id.toString() === filters.customer_id)?.name;

  /* ─────────────────────────────────────────
     MEMOIZED VIEWS
  ───────────────────────────────────────── */
  const gridView = useMemo(() => (
    <div className="space-y-4">
      <p className="text-sm text-gray-700">
        Showing{" "}
        <span className="font-semibold text-black">{distributions.length}</span>{" "}
        distribution{distributions.length !== 1 ? "s" : ""}
      </p>

      {/*
        Responsive grid:
          • 1 column  on mobile  (< 640 px)
          • 2 columns on tablet  (≥ 640 px)
          • 3 columns on desktop (≥ 1280 px)
        items-start prevents cards from stretching to fill row height.
        A card in edit mode uses data-[editing]:col-span-full to span all columns.
      */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 items-start">
        {distributions.map((dist) => (
          <DistributionCard
            key={dist.id}
            dist={dist}
            onStatusChange={(_, newStatus) => updateStatus(dist, newStatus)}
            onDelete={() => handleDeleteDistribution(dist.id)}
            onRefresh={fetchDistributions}
          />
        ))}
      </div>
    </div>
  ), [distributions, updateStatus, handleDeleteDistribution, fetchDistributions]);

  const listView = useMemo(() => (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10" />
              <TableHead>Customer</TableHead>
              <TableHead>Order Date</TableHead>
              <TableHead className="text-right">Total Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {distributions.map((dist) => (
              <DistributionRow
                key={dist.id}
                dist={dist}
                onRefresh={fetchDistributions}
                onDelete={handleDeleteDistribution}
                allProducts={products}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  ), [distributions, fetchDistributions, handleDeleteDistribution, products]);

  /* ─────────────────────────────────────────
     RENDER
  ───────────────────────────────────────── */
  return (
    <div className="space-y-6">

      {/* ── View Toggle ── */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={viewMode === "grid" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("grid")}
            className="gap-2"
          >
            <Grid className="w-4 h-4" />
            <span className="hidden sm:inline">Cards</span>
          </Button>
          <Button
            variant={viewMode === "list" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("list")}
            className="gap-2"
          >
            <List className="w-4 h-4" />
            <span className="hidden sm:inline">List</span>
          </Button>
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-gray-700" />
          <h3 className="text-lg font-semibold text-black">Filters</h3>
          {hasActiveFilters && (
            <Badge className="bg-gray-900 text-white border-gray-900">Active</Badge>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Customer Filter */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
              <User className="w-4 h-4 text-gray-600" /> Customer
            </label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between border-gray-300"
                >
                  {selectedCustomerName || "All customers"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[300px] p-0">
                <Command>
                  <CommandInput placeholder="Search customers…" />
                  <CommandList>
                    <CommandEmpty>No customer found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        key="all"
                        onSelect={() => handleFilterChange("customer_id", "")}
                      >
                        All customers
                      </CommandItem>
                      {customers.map((c) => (
                        <CommandItem
                          key={c.id}
                          onSelect={() =>
                            handleFilterChange("customer_id", c.id.toString())
                          }
                        >
                          {c.name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* Status Filter */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">Status</label>
            <Select
              value={filters.status}
              onValueChange={(val) => handleFilterChange("status", val)}
            >
              <SelectTrigger className="w-full border-gray-300">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="won">Won</SelectItem>
                <SelectItem value="delivered">Delivered</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Clear Button */}
          <div className="flex items-end gap-2 md:col-span-2 lg:col-span-2">
            {hasActiveFilters && (
              <Button
                onClick={clearFilters}
                variant="outline"
                className="flex-1 border-gray-400 hover:bg-gray-100"
              >
                <X className="w-4 h-4 mr-2" /> Clear
              </Button>
            )}
          </div>
        </div>

        {hasActiveFilters && (
          <p className="text-sm text-muted-foreground mt-4">
            Showing {distributions.length} distribution{distributions.length !== 1 ? "s" : ""}
          </p>
        )}
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-12 flex flex-col items-center justify-center">
          <RefreshCw className="w-12 h-12 text-black animate-spin mb-4" />
          <p className="text-gray-700 font-medium">Loading distributions…</p>
        </div>
      ) : distributions.length === 0 ? (
        <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-12 flex flex-col items-center justify-center text-center">
          <div className="p-4 bg-gray-100 rounded-full mb-4">
            <AlertCircle className="w-12 h-12 text-gray-500" />
          </div>
          <h3 className="text-lg font-semibold text-black mb-2">No distributions found</h3>
          <p className="text-gray-600 mb-4">
            {hasActiveFilters
              ? "Try adjusting your filters or create a new distribution."
              : "Get started by adding your first distribution."}
          </p>
        </div>
      ) : (
        <>
          {/* GRID VIEW — lazy mount, stays in DOM after first render */}
          {hasShownGrid && (
            <div className={viewMode === "grid" ? "block" : "hidden"}>
              {gridView}
            </div>
          )}

          {/* LIST VIEW — lazy mount, stays in DOM after first render */}
          {hasShownList && (
            <div className={viewMode === "list" ? "block" : "hidden"}>
              {listView}
            </div>
          )}
        </>
      )}
    </div>
  );
}