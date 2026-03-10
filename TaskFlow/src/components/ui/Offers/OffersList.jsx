import React, { useEffect, useMemo, useState } from "react";
import OfferCard from "./OfferCard";
import { Input } from "@/components/ui/shadcn_components/input";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import { Label } from "@/components/ui/shadcn_components/label";
import { 
  Search, 
  Filter, 
  X, 
  RefreshCcw, 
  Package,
  Calendar,
  Tag
} from "lucide-react";

const TYPE_OPTIONS = [
  { value: "ALL", label: "All types" },
  { value: "OFFER", label: "Offer" },
  { value: "TENDER", label: "Tender" },
];

// Helper: parse created_at "YYYY-MM-DD HH:mm:ss"
function parseCreatedAt(val) {
  if (!val) return null;
  const d = new Date(String(val).replace(" ", "T"));
  return isNaN(d.getTime()) ? null : d;
}

// Helper: parse input="YYYY-MM-DD" as start of that day
function startOfDay(ymd) {
  if (!ymd) return null;
  const d = new Date(`${ymd}T00:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

export default function OffersList({
  baseUrl,
  listEndpoint = "/get_leads.php",
  convertEndpoint = "/convert_to_project.php",
  deleteEndpoint = "/delete_lead.php",
  openBase = "",
  onConverted,
  onDeleted,
  customers = [],
  loadingCustomers = false,
}) {
  const [loading, setLoading] = useState(true);
  const [offers, setOffers] = useState([]);
  const [error, setError] = useState("");

  // Filters
  const [titleQuery, setTitleQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState(""); // "YYYY-MM-DD"

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`${baseUrl}${listEndpoint}`);
        const json = await res.json();
        if (!alive) return;
        if (json?.success) {
          setOffers(json.offers || []);
        } else {
          setError(json?.message || "Failed to load offers.");
        }
      } catch (e) {
        console.error(e);
        if (alive) setError("Network error while loading offers.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [baseUrl, listEndpoint]);

  function handleDeletedLocal(id) {
    setOffers((prev) => prev.filter((o) => String(o.id) !== String(id)));
    onDeleted?.(id);
  }

  // Client-side filtering
  const filtered = useMemo(() => {
    const q = titleQuery.trim().toLowerCase();
    const dateVal = startOfDay(dateFilter);

    return (offers || []).filter((o) => {
      // Title filter
      if (q) {
        const title = String(o?.title ?? "").toLowerCase();
        if (!title.includes(q)) return false;
      }

      // Type filter
      if (typeFilter && typeFilter !== "ALL") {
        const t = String(o?.offer_type ?? "");
        if (t !== typeFilter) return false;
      }

      // Date filter — show offers created on or after the chosen date
      if (dateVal) {
        const created = parseCreatedAt(o?.created_at);
        if (!created || created < dateVal) return false;
      }

      return true;
    });
  }, [offers, titleQuery, typeFilter, dateFilter]);

  const hasActiveFilters = titleQuery || (typeFilter && typeFilter !== "ALL") || dateFilter;

  function clearFilters() {
    setTitleQuery("");
    setTypeFilter("ALL");
    setDateFilter("");
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <RefreshCcw className="w-8 h-8 text-muted-foreground animate-spin mb-3" />
        <span className="text-sm text-muted-foreground">Loading offers...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-destructive/50 rounded-lg p-4 bg-destructive/10">
        <div className="flex items-start gap-3">
          <X className="w-5 h-5 text-destructive mt-0.5 flex-shrink-0" />
          <p className="text-sm font-medium text-destructive">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* FILTERS */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-muted-foreground" />
            <span className="font-medium">Filters</span>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-2">
              <X size={14} />
              Clear All
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Title Search */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2 text-sm">
              <Search className="w-4 h-4 text-muted-foreground" />
              Title
            </Label>
            <Input
              type="text"
              placeholder="Search title..."
              value={titleQuery}
              onChange={(e) => setTitleQuery(e.target.value)}
            />
          </div>

          {/* Type Filter */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2 text-sm">
              <Tag className="w-4 h-4 text-muted-foreground" />
              Type
            </Label>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger>
                <SelectValue placeholder="All types" />
              </SelectTrigger>
              <SelectContent>
                {TYPE_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date Filter */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2 text-sm">
              <Calendar className="w-4 h-4 text-muted-foreground" />
              Created After
            </Label>
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="text-sm text-muted-foreground">
            Showing {filtered.length} of {offers.length} offers
          </div>
        )}
      </div>

      {/* RESULTS */}
      {!offers?.length ? (
        <div className="border rounded-lg p-12">
          <div className="flex flex-col items-center gap-3">
            <Package className="w-12 h-12 text-muted-foreground" />
            <div className="text-center">
              <p className="text-sm font-medium">No offers yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Create your first offer using the form above
              </p>
            </div>
          </div>
        </div>
      ) : !filtered.length ? (
        <div className="border rounded-lg p-12">
          <div className="flex flex-col items-center gap-3">
            <Package className="w-12 h-12 text-muted-foreground" />
            <div className="text-center">
              <p className="text-sm font-medium">No matches found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Try adjusting your filters
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((o) => (
            <OfferCard
              key={o.id}
              item={o}
              baseUrl={baseUrl}
              convertEndpoint={convertEndpoint}
              downloadEndpoint="/download_attachment.php"
              deleteEndpoint={deleteEndpoint}
              openBase={openBase}
              onConverted={onConverted}
              onDeleted={handleDeletedLocal}
              customers={customers}
              loadingCustomers={loadingCustomers}
            />
          ))}
        </div>
      )}
    </div>
  );
}