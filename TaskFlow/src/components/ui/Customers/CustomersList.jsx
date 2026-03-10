import React, { useEffect, useState, useCallback } from "react";
import CustomerCard from "./CustomerCard";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "../shadcn_components/table";
import {
  Search,
  X,
  RefreshCcw,
  Users,
  LayoutGrid,
  List,
  Filter,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function CustomersList({ refresh }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(
    () => localStorage.getItem("customers.search") || ""
  );

  const [viewMode, setViewMode] = useState(
    () => localStorage.getItem("customers.viewMode") || "cards"
  );

  const navigate = useNavigate();

  // ===============================
  // Fetch customers
  // ===============================
  const fetchCustomers = useCallback(() => {
    setLoading(true);
    fetch(`${BASE_URL}/get_customers.php`)
      .then((res) => res.json())
      .then((data) => {
        setCustomers(data || []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching customers:", err);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers, refresh]);

  // Persist search filter
  useEffect(() => {
    localStorage.setItem("customers.search", search);
  }, [search]);

  // Persist view mode
  useEffect(() => {
    localStorage.setItem("customers.viewMode", viewMode);
  }, [viewMode]);

  // ===============================
  // Search filter
  // ===============================
  const visibleCustomers = customers.filter((c) => {
    const term = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      (c.email && c.email.toLowerCase().includes(term))
    );
  });

  const hasActiveFilters = search.trim().length > 0;

  const clearFilters = () => {
    setSearch("");
    localStorage.removeItem("customers.search");
  };

  // ===============================
  // Loading state
  // ===============================
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <RefreshCcw className="w-8 h-8 text-muted-foreground animate-spin mb-3" />
        <span className="text-sm text-muted-foreground">
          Loading customers...
        </span>
      </div>
    );
  }

  // ===============================
  // Empty state
  // ===============================
  if (customers.length === 0) {
    return (
      <div className="border rounded-lg p-12">
        <div className="flex flex-col items-center gap-3">
          <Users className="w-12 h-12 text-muted-foreground" />
          <div className="text-center">
            <p className="text-sm font-medium">No customers yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Add your first customer to get started
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            variant={viewMode === "cards" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("cards")}
            className="gap-2"
          >
            <LayoutGrid className="w-4 h-4" />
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

      {/* FILTERS */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter size={18} className="text-muted-foreground" />
            <span className="font-medium">Filter Customers</span>
          </div>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-2">
              <X size={14} />
              Clear All
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="text-sm text-muted-foreground">
            Showing {visibleCustomers.length} of {customers.length} customers
          </div>
        )}
      </div>

      {/* ===============================
          CUSTOMER VIEW
      =============================== */}
      {visibleCustomers.length > 0 ? (
        viewMode === "cards" ? (
          <div className="grid gap-6 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
            {visibleCustomers.map((customer) => (
              <CustomerCard
                key={customer.id}
                customer={customer}
                onClick={() =>
                  navigate(`/customers/${customer.id}`, {
                    state: { name: customer.name },
                  })
                }
                onUpdated={fetchCustomers}
                onDeleted={fetchCustomers}
              />
            ))}
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phone</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {visibleCustomers.map((customer) => (
                  <TableRow
                    key={customer.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() =>
                      navigate(`/customers/${customer.id}`, {
                        state: { name: customer.name },
                      })
                    }
                  >
                    <TableCell className="font-medium">
                      {customer.name}
                    </TableCell>
                    <TableCell>{customer.email || "—"}</TableCell>
                    <TableCell>{customer.phone || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )
      ) : (
        <div className="border rounded-lg p-12">
          <div className="flex flex-col items-center gap-3">
            <Users className="w-10 h-10 text-muted-foreground" />
            <div className="text-center">
              <p className="text-sm font-medium">No matches found</p>
              <p className="text-xs text-muted-foreground mt-1">
                Try adjusting your search
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}