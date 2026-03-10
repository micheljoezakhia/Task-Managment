import { useEffect, useMemo, useState } from "react";
import CarCard from "@/components/ui/Cars/CarCard";
import BookingDialog from "@/components/ui/Cars/BookingDialog";
import PreviousBookingsDialog from "@/components/ui/Cars/PreviousBookingsDialog";
import PageHero from "@/components/ui/Home/PageHero";
import { Search, Filter, X, Settings } from "lucide-react";
import LogisticsBookingsPage from "@/components/ui/Cars/LogistictsBookingPage";
import { Button } from "@/components/ui/shadcn_components/button";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const VEHICLE_TYPES = ["SMALL", "FIVE-SEATER", "VAN", "TRUCK"];

function normalizeType(val) {
  return String(val ?? "")
    .trim()
    .toUpperCase()
    .replace(/_/g, "-")
    .replace(/\s+/g, " ");
}

export default function CarsPage() {
  const [cars, setCars] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [bookingCar, setBookingCar] = useState(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [showConsole, setShowConsole] = useState(false);
  const [loading, setLoading] = useState(true);

  // Filters
  const [query, setQuery] = useState("");
  const [typeFilters, setTypeFilters] = useState(new Set());
  const [brand, setBrand] = useState("");
  const [sort, setSort] = useState("name-asc"); // kept for compatibility

  useEffect(() => {
    setLoading(true);
    fetch(`${BASE_URL}/car.php`)
      .then((res) => res.json())
      .then((data) => setCars(Array.isArray(data) ? data : []))
      .catch((err) => console.error("Failed to fetch cars:", err))
      .finally(() => setLoading(false));
  }, []);

  // Derived data
  const brands = useMemo(() => {
    const set = new Set(
      cars.map((c) => (c.brand || "").trim()).filter(Boolean)
    );
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [cars]);

  const typeCounts = useMemo(() => {
    const counts = {};
    VEHICLE_TYPES.forEach((t) => (counts[t] = 0));
    for (const c of cars) {
      const key = normalizeType(c.vehicle_type || c.vehicle_type_norm);
      if (counts[key] !== undefined) counts[key] += 1;
    }
    return counts;
  }, [cars]);

  const filteredCars = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cars.filter((c) => {
      const nType = normalizeType(c.vehicle_type_norm || c.vehicle_type);
      const matchesText =
        !q ||
        (c.name ?? "").toLowerCase().includes(q) ||
        (c.brand ?? "").toLowerCase().includes(q) ||
        (c.type ?? "").toLowerCase().includes(q) ||
        String(c.number ?? "").toLowerCase().includes(q);

      const matchesType = typeFilters.size === 0 || typeFilters.has(nType);
      const matchesBrand = !brand || (c.brand ?? "") === brand;

      return matchesText && matchesType && matchesBrand;
    });
  }, [cars, query, typeFilters, brand, sort]);

  function toggleType(t) {
    const key = normalizeType(t);
    setTypeFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function clearFilters() {
    setQuery("");
    setTypeFilters(new Set());
    setBrand("");
    setSort("name-asc");
  }

  function handleBook(car) {
    setBookingCar(car);
    setBookingModalOpen(true);
  }

  function handleBookingClose() {
    setBookingCar(null);
    setBookingModalOpen(false);
  }

  const hasActiveFilters = query || brand || typeFilters.size > 0;

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      {/* Page Hero */}
      <PageHero
        title="Cars"
        description="View and book cars all in one place"
      />

      {/* Action Buttons Section */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex flex-wrap gap-3">
            {/* PreviousBookingsDialog now contains its own trigger button */}
            <PreviousBookingsDialog />

            <Button
              onClick={() => setShowConsole((v) => !v)}
              variant="outline"
              className="border-gray-300 hover:bg-gray-50 font-medium shadow-sm"
            >
              <Settings className="w-4 h-4 mr-2" />
              {showConsole ? "Hide Logistics Console" : "Show Logistics Console"}
            </Button>
          </div>
        </div>

        {/* Logistics Console (conditionally shown) */}
        {showConsole && (
          <div className="mt-4 pt-4 border-t border-gray-200">
            <LogisticsBookingsPage />
          </div>
        )}
      </div>

      {/* Filters Section */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-gray-600" />
          <h3 className="text-base font-semibold text-gray-900">Search & Filters</h3>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-end">
          {/* Search */}
          <div className="lg:col-span-6">
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                aria-label="Search cars"
                type="text"
                placeholder="Name, brand, type or number..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
              />
            </div>
          </div>

          {/* Brand */}
          <div className="lg:col-span-5">
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Brand
            </label>
            <select
              aria-label="Filter by brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Button */}
          <div className="lg:col-span-1">
            <label className="mb-2 block text-sm font-medium text-gray-700 lg:opacity-0">
              Reset
            </label>
            <Button
              onClick={clearFilters}
              variant="outline"
              className="w-full border-gray-300 hover:bg-gray-50 font-medium"
            >
              <X className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Reset</span>
            </Button>
          </div>
        </div>

        {/* Vehicle Type Filter Chips */}
        <div className="pt-4 border-t border-gray-200">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-sm font-medium text-gray-700">Vehicle Type:</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {VEHICLE_TYPES.map((tKey) => {
              const active = typeFilters.has(tKey);
              return (
                <button
                  key={tKey}
                  onClick={() => toggleType(tKey)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "border-gray-900 bg-gray-900 text-white shadow-sm"
                      : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span>{tKey === "FIVE-SEATER" ? "5-SEATER" : tKey}</span>
                  <span className={active ? "opacity-90" : "text-gray-500"}>
                    ({typeCounts[tKey] ?? 0})
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Filters Summary */}
        {hasActiveFilters && (
          <div className="pt-4 border-t border-gray-200">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-gray-700">Active Filters:</span>
              {query && (
                <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">
                  Search: "{query}"
                </span>
              )}
              {brand && (
                <span className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">
                  Brand: {brand}
                </span>
              )}
              {Array.from(typeFilters).map((t) => (
                <span key={t} className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700">
                  {t}
                </span>
              ))}
              <button
                onClick={clearFilters}
                className="ml-2 text-sm font-medium text-gray-600 hover:text-gray-900 underline underline-offset-2"
              >
                Clear all
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Results Section */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-64 animate-pulse rounded-lg border border-gray-200 bg-gray-50"
              >
                <div className="h-32 rounded-t-lg bg-gray-200" />
                <div className="space-y-3 p-4">
                  <div className="h-4 w-2/3 rounded bg-gray-200" />
                  <div className="h-3 w-1/2 rounded bg-gray-200" />
                  <div className="h-8 w-24 rounded bg-gray-200" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredCars.length === 0 && (
          <div className="text-center py-12">
            <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center">
              <Search className="h-6 w-6 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              No cars match your filters
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Try adjusting your search, brand, or vehicle type filters.
            </p>
            <Button
              onClick={clearFilters}
              variant="outline"
              className="border-gray-300 hover:bg-gray-50 font-medium"
            >
              Reset filters
            </Button>
          </div>
        )}

        {/* Cars Grid */}
        {!loading && filteredCars.length > 0 && (
          <>
            <div className="mb-4">
              <p className="text-sm text-gray-600">
                Showing <span className="font-semibold text-gray-900">{filteredCars.length}</span> {filteredCars.length === 1 ? 'car' : 'cars'}
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredCars.map((car) => (
                <CarCard key={car.id} car={car} onBook={handleBook} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Booking Dialog */}
      {bookingCar && (
        <BookingDialog
          open={bookingModalOpen}
          onClose={handleBookingClose}
          car={bookingCar}
          project={selectedProject}
        />
      )}
    </div>
  );
}