import React, { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import {
  Loader2,
  Search,
  CarFront,
  CalendarDays,
  User2,
  Filter,
  Calendar as CalendarIcon,
  Table as TableIcon,
  ChevronLeft,
  ChevronRight,
  History,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  addMonths,
  isSameMonth,
} from "date-fns";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const STATUS_OPTIONS = ["Pending", "Confirmed", "Cancelled"];

export default function PreviousBookingsDialog() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  const [bookings, setBookings] = useState([]);
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState("start_date");
  const [sortDir, setSortDir] = useState("desc");

  const [carId, setCarId] = useState("");
  const [requester, setRequester] = useState("");
  const [driver, setDriver] = useState("");
  const [project, setProject] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusSet, setStatusSet] = useState(new Set());

  const toLocalDate = (s) => {
    if (!s) return null;
    if (/\d{2}T\d{2}:\d{2}/.test(s)) return new Date(s);
    return new Date(`${s}T00:00:00`);
  };

  const [viewMode, setViewMode] = useState("table");
  const [monthCursor, setMonthCursor] = useState(new Date());

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const [prevRes, carsRes] = await Promise.all([
          fetch(`${BASE_URL}/previous_car_booking.php`),
          fetch(`${BASE_URL}/car.php`),
        ]);
        const prevData = await prevRes.json();
        const carsData = await carsRes.json();
        if (!cancelled) {
          setBookings(Array.isArray(prevData) ? prevData : []);
          setCars(Array.isArray(carsData) ? carsData : []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open]);

  const carLabelById = useMemo(() => {
    const map = {};
    for (const c of cars) {
      map[String(c.id)] = (c.brand ? `${c.name} (${c.brand})` : c.name) || String(c.id);
    }
    return map;
  }, [cars]);

  const filteredAndSorted = useMemo(() => {
    const s = search.trim().toLowerCase();
    const req = requester.trim().toLowerCase();
    const drv = driver.trim().toLowerCase();
    const prj = project.trim().toLowerCase();
    const carIdStr = String(carId || "");

    const filtered = bookings.filter((b) => {
      const haystack = [
        b.car_name,
        b.username,
        b.project,
        b.status,
        b.driver_username || "",
      ].join(" ").toLowerCase();

      if (s && !haystack.includes(s)) return false;

      if (carIdStr) {
        const bookingCarIdStr = b.car_id != null ? String(b.car_id) : "";
        if (bookingCarIdStr) {
          if (bookingCarIdStr !== carIdStr) return false;
        } else {
          const wanted = (carLabelById[carIdStr] || "").toLowerCase();
          if (!b.car_name || b.car_name.toLowerCase() !== wanted) return false;
        }
      }

      if (req && !(b.username || "").toLowerCase().includes(req)) return false;
      if (drv && !(b.driver_username || "").toLowerCase().includes(drv)) return false;
      if (prj && !(b.project || "").toLowerCase().includes(prj)) return false;

      if (dateFrom && toLocalDate(b.start_date) < toLocalDate(dateFrom)) return false;
      if (dateTo && toLocalDate(b.end_date) > toLocalDate(dateTo)) return false;

      if (statusSet.size > 0) {
        const norm = String(b.status || "").toLowerCase();
        const has =
          (statusSet.has("Pending") && norm === "pending") ||
          (statusSet.has("Confirmed") && norm === "confirmed") ||
          (statusSet.has("Cancelled") && (norm === "cancelled" || norm === "canceled"));
        if (!has) return false;
      }

      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sortKey === "start_date" || sortKey === "end_date") {
        const dA = toLocalDate(a[sortKey]);
        const dB = toLocalDate(b[sortKey]);
        return sortDir === "asc" ? dA - dB : dB - dA;
      } else {
        const aVal = (a[sortKey] || "").toString().toLowerCase();
        const bVal = (b[sortKey] || "").toString().toLowerCase();
        if (aVal < bVal) return sortDir === "asc" ? -1 : 1;
        if (aVal > bVal) return sortDir === "asc" ? 1 : -1;
        return 0;
      }
    });

    return sorted;
  }, [bookings, search, requester, driver, project, dateFrom, dateTo, statusSet, sortKey, sortDir, carId, carLabelById]);

  const toggleSort = (key) => {
    if (sortKey === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDir("asc"); }
  };
  
  const toggleStatus = (key) => {
    setStatusSet(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  
  const clearFilters = () => {
    setSearch(""); setCarId(""); setRequester(""); setDriver(""); setProject("");
    setDateFrom(""); setDateTo(""); setStatusSet(new Set()); setSortKey("start_date"); setSortDir("desc");
  };

  const calStart = startOfWeek(startOfMonth(monthCursor), { weekStartsOn: 1 });
  const calEnd = endOfWeek(endOfMonth(monthCursor), { weekStartsOn: 1 });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  const prevMonth = () => setMonthCursor(d => addMonths(d, -1));
  const nextMonth = () => setMonthCursor(d => addMonths(d, 1));
  const thisMonth = () => setMonthCursor(new Date());

  const bookingsByDay = useMemo(() => {
    const map = new Map();
    for (const day of days) map.set(+day, []);
    for (const b of filteredAndSorted) {
      const sDate = toLocalDate(b.start_date);
      const eDate = toLocalDate(b.end_date);
      if (!sDate || !eDate) continue;
      for (const d of days) if (d >= sDate && d <= eDate) map.get(+d).push(b);
    }
    return map;
  }, [days, filteredAndSorted]);

  const chipClass = (s) => {
    const base = "inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium";
    const k = String(s || "").toLowerCase();
    if (k === "confirmed") return `${base} bg-green-100 text-green-700`;
    if (k === "pending") return `${base} bg-yellow-100 text-yellow-800`;
    if (k === "cancelled" || k === "canceled") return `${base} bg-gray-100 text-gray-700`;
    return `${base} bg-gray-100 text-gray-700`;
  };

  return (
    <>
      <Button 
        onClick={() => setOpen(true)} 
        className="bg-black hover:bg-gray-900 text-white font-medium shadow-md"
      >
        <History className="w-4 h-4 mr-2" />
        Previous Bookings
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-screen h-screen max-w-[100vw] sm:max-w-[100vw] p-8 rounded-none shadow-none overflow-hidden flex flex-col bg-gray-50">
          
          <DialogHeader className="pb-4 border-b border-gray-200 bg-white rounded-lg shadow-sm p-6 mb-6">
            <div className="flex items-center justify-between gap-3">
              <DialogTitle className="text-2xl font-semibold flex items-center gap-2 text-gray-900">
                <CarFront className="w-6 h-6 text-gray-700" />
                {t("previous_car_bookings")}
              </DialogTitle>

              <div className="flex items-center gap-2">
                <Button
                  variant={viewMode === "table" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setViewMode("table")}
                  className={viewMode === "table" ? "bg-gray-900 hover:bg-gray-800" : "border-gray-300"}
                >
                  <TableIcon className="w-4 h-4 mr-2" />
                  Table
                </Button>
                <Button
                  variant={viewMode === "calendar" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setViewMode("calendar")}
                  className={viewMode === "calendar" ? "bg-gray-900 hover:bg-gray-800" : "border-gray-300"}
                >
                  <CalendarIcon className="w-4 h-4 mr-2" />
                  Calendar
                </Button>
              </div>
            </div>
          </DialogHeader>

          <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6 mb-6">
            <div className="flex items-center gap-2 mb-4">
              <Filter className="w-5 h-5 text-gray-600" />
              <h3 className="text-base font-semibold text-gray-900">Search & Filters</h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-6 gap-4">
              <div className="lg:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  {t("Search")}
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <Input
                    placeholder={t("Search by car, user, driver, project or status")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 border-gray-300 focus:ring-gray-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Car</label>
                <select
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                  value={carId}
                  onChange={(e) => setCarId(e.target.value)}
                >
                  <option value="">{t("All cars")}</option>
                  {cars.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.brand ? `${c.name} (${c.brand})` : c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("user")}</label>
                <Input 
                  placeholder={t("Requester username")} 
                  value={requester} 
                  onChange={(e) => setRequester(e.target.value)}
                  className="border-gray-300 focus:ring-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("Driver")}</label>
                <Input 
                  placeholder={t("Driver username")} 
                  value={driver} 
                  onChange={(e) => setDriver(e.target.value)}
                  className="border-gray-300 focus:ring-gray-900"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("project")}</label>
                <Input 
                  placeholder={t("Project name")} 
                  value={project} 
                  onChange={(e) => setProject(e.target.value)}
                  className="border-gray-300 focus:ring-gray-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-6 gap-4 mt-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("From")}</label>
                <Input 
                  type="date" 
                  value={dateFrom} 
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="border-gray-300 focus:ring-gray-900"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("To")}</label>
                <Input 
                  type="date" 
                  value={dateTo} 
                  onChange={(e) => setDateTo(e.target.value)}
                  className="border-gray-300 focus:ring-gray-900"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block text-sm font-medium text-gray-700 mb-2">{t("Status")}</label>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((s) => {
                    const active = statusSet.has(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleStatus(s)}
                        className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${
                          active
                            ? "border-gray-900 bg-gray-900 text-white shadow-sm"
                            : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-end">
                <Button 
                  variant="outline" 
                  onClick={clearFilters} 
                  className="w-full border-gray-300 hover:bg-gray-50 font-medium"
                >
                  {t("Reset")}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-hidden">
            {viewMode === "table" ? (
              <div className="bg-white rounded-lg shadow-lg border border-gray-200 h-full overflow-auto">
                {loading ? (
                  <div className="flex justify-center items-center h-64">
                    <Loader2 className="animate-spin w-6 h-6 text-gray-500" />
                  </div>
                ) : filteredAndSorted.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-64 text-gray-500">
                    <CalendarDays className="w-10 h-10 mb-3 opacity-50" />
                    <p>{t("no_previous_bookings")}</p>
                  </div>
                ) : (
                  <table className="min-w-full text-sm text-left">
                    <thead className="sticky top-0 bg-gray-100 border-b border-gray-200 text-gray-700 text-xs uppercase tracking-wide">
                      <tr>
                        <th className="px-4 py-3 cursor-pointer select-none hover:bg-gray-200" onClick={() => toggleSort("car_name")}>
                          {t("car")} {sortKey === "car_name" && (sortDir === "asc" ? "↑" : "↓")}
                        </th>
                        <th className="px-4 py-3 cursor-pointer select-none hover:bg-gray-200" onClick={() => toggleSort("username")}>
                          {t("user")} {sortKey === "username" && (sortDir === "asc" ? "↑" : "↓")}
                        </th>
                        <th className="px-4 py-3 cursor-pointer select-none hover:bg-gray-200" onClick={() => toggleSort("driver_username")}>
                          {t("driver")} {sortKey === "driver_username" && (sortDir === "asc" ? "↑" : "↓")}
                        </th>
                        <th className="px-4 py-3">{t("project")}</th>
                        <th className="px-4 py-3 cursor-pointer select-none hover:bg-gray-200" onClick={() => toggleSort("start_date")}>
                          {t("start_date")} {sortKey === "start_date" && (sortDir === "asc" ? "↑" : "↓")}
                        </th>
                        <th className="px-4 py-3 cursor-pointer select-none hover:bg-gray-200" onClick={() => toggleSort("end_date")}>
                          {t("end_date")} {sortKey === "end_date" && (sortDir === "asc" ? "↑" : "↓")}
                        </th>
                        <th className="px-4 py-3">{t("status")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 bg-white">
                      {filteredAndSorted.map((b) => (
                        <tr key={b.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-3 font-medium text-gray-800 whitespace-nowrap">
                            {b.car_name}
                          </td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <User2 className="w-4 h-4 text-gray-400" />
                              {b.username}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <User2 className="w-4 h-4 text-gray-400" />
                              {b.driver_username || "—"}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                            {b.project}
                          </td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                            {format(toLocalDate(b.start_date), "MMM d, yyyy")}
                          </td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                            {format(toLocalDate(b.end_date), "MMM d, yyyy")}
                          </td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">
                            {(() => {
                              const base = "px-2 py-1 rounded-full text-xs font-semibold capitalize inline-block";
                              const s = String(b.status || "").toLowerCase();
                              if (s === "pending") return <span className={`${base} bg-yellow-100 text-yellow-800`}>{b.status}</span>;
                              if (s === "confirmed") return <span className={`${base} bg-green-100 text-green-700`}>{b.status}</span>;
                              if (s === "cancelled" || s === "canceled") return <span className={`${base} bg-gray-100 text-gray-700`}>{b.status}</span>;
                              return <span className={`${base} bg-gray-100 text-gray-700`}>{b.status || "—"}</span>;
                            })()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6 h-full overflow-auto">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={prevMonth} className="border-gray-300">
                        <ChevronLeft className="w-4 h-4" />
                      </Button>
                      <div className="text-lg font-semibold text-gray-900">{format(monthCursor, "MMMM yyyy")}</div>
                      <Button variant="outline" size="sm" onClick={nextMonth} className="border-gray-300">
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    </div>
                    <Button variant="outline" size="sm" onClick={thisMonth} className="border-gray-300">
                      {t("Today")}
                    </Button>
                  </div>

                  <div className="grid grid-cols-7 gap-px text-center text-xs uppercase text-gray-500 font-medium">
                    {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map((d) => (
                      <div key={d} className="py-2">{d}</div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-px rounded-lg overflow-hidden border border-gray-200">
                    {days.map((day) => {
                      const inMonth = isSameMonth(day, monthCursor);
                      const key = +day;
                      const dayBookings = bookingsByDay.get(key) || [];
                      return (
                        <div
                          key={key}
                          className={`min-h-[120px] bg-white p-2 flex flex-col gap-1 ${inMonth ? "" : "bg-gray-50"}`}
                        >
                          <div className="text-[11px] font-medium text-gray-600">{format(day, "d")}</div>
                          <div className="flex-1 space-y-1 overflow-auto">
                            {dayBookings.slice(0, 4).map((b) => (
                              <div key={`${b.id}-${key}`} className="rounded-md px-2 py-1 border border-gray-200 text-xs bg-gray-50">
                                <div className={chipClass(b.status)}>{b.status}</div>
                                <div className="truncate font-medium text-gray-900">
                                  {b.car_name || carLabelById[String(b.car_id)] || `#${b.car_id}`}
                                </div>
                                <div className="truncate text-[11px] text-gray-600">
                                  {b.driver_username}{b.project ? ` · ${b.project}` : ""}
                                </div>
                              </div>
                            ))}
                            {dayBookings.length > 4 && (
                              <div className="text-[11px] text-gray-500">+{dayBookings.length - 4} more</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-6">
            <Button 
              onClick={() => setOpen(false)} 
              variant="outline" 
              className="border-gray-300 hover:bg-gray-50 font-medium"
            >
              {t("Close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}