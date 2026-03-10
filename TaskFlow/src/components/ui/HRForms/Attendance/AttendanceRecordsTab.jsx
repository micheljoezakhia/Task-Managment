import { useEffect, useState } from "react";
import { FileText, RefreshCcw, X, MapPin, Filter, Check, ChevronsUpDown, Calendar as CalendarIcon, QrCode } from "lucide-react";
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
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/shadcn_components/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/shadcn_components/popover";
import { Calendar } from "@/components/ui/shadcn_components/calendar";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

// ─────────────────────────────────────────────
// Utility helpers
// ─────────────────────────────────────────────
function fmtDate(dStr) {
  if (!dStr) return "-";
  const d = new Date(dStr);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function fmtTime(dtStr) {
  if (!dtStr) return "-";
  const d = new Date(dtStr);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function fmtDuration(mins) {
  if (mins === null || mins === undefined) return "-";
  const m = Number(mins);
  if (Number.isNaN(m)) return "-";
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h <= 0) return `${r}m`;
  return `${h}h ${r}m`;
}

function formatDateToISO(date) {
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// ─────────────────────────────────────────────
// Status Badge
// ─────────────────────────────────────────────
function StatusBadge({ status }) {
  const base = "inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border";
  if (status === "completed") return <span className={`${base} bg-green-50 text-green-700 border-green-200`}>Completed</span>;
  if (status === "in_progress") return <span className={`${base} bg-blue-50 text-blue-700 border-blue-200`}>In Progress</span>;
  if (status === "incomplete") return <span className={`${base} bg-yellow-50 text-yellow-800 border-yellow-200`}>Incomplete</span>;
  return <span className={`${base} bg-gray-50 text-gray-700 border-gray-200`}>{status || "Unknown"}</span>;
}

// ─────────────────────────────────────────────
// Attendance Detail Modal
// ─────────────────────────────────────────────
function AttendanceDetailModal({ row, onClose }) {
  if (!row) return null;

  const mapIn = row.clock_in_lat && row.clock_in_lng
    ? `https://maps.google.com/?q=${row.clock_in_lat},${row.clock_in_lng}`
    : null;

  const mapOut = row.clock_out_lat && row.clock_out_lng
    ? `https://maps.google.com/?q=${row.clock_out_lat},${row.clock_out_lng}`
    : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 backdrop-blur-sm">
      <div className="bg-white rounded-lg border border-gray-300 max-w-lg w-full relative shadow-xl">
        <button onClick={onClose} className="absolute top-3 right-3 text-gray-500 hover:text-gray-900">
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 space-y-4">
          <h3 className="text-lg font-semibold text-gray-900 border-b pb-2">Record Details</h3>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-gray-500 text-xs uppercase font-bold">Employee</p>
              <p className="font-medium text-gray-900">{row.username}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase font-bold">Status</p>
              <StatusBadge status={row.status} />
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase font-bold">Clock In</p>
              <p>{fmtDate(row.clock_in)} at {fmtTime(row.clock_in)}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase font-bold">Clock Out</p>
              <p>{row.clock_out ? `${fmtDate(row.clock_out)} at ${fmtTime(row.clock_out)}` : "Not clocked out"}</p>
            </div>
            <div>
              <p className="text-gray-500 text-xs uppercase font-bold">Duration</p>
              <p>{fmtDuration(row.duration_minutes)}</p>
            </div>
            
            <div>
              <p className="text-gray-500 text-xs uppercase font-bold">Clock Method</p>
              <p className="capitalize flex items-center gap-1">
                {row.clock_method === 'qr_code' ? (
                  <>
                    <QrCode className="w-3 h-3" />
                    QR Code
                  </>
                ) : (
                  <>
                    <MapPin className="w-3 h-3" />
                    GPS
                  </>
                )}
              </p>
            </div>
            
            {row.location_name && (
              <div className="col-span-2">
                <p className="text-gray-500 text-xs uppercase font-bold">Location</p>
                <p className="font-medium flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-blue-600" />
                  {row.location_name}
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 border-t space-y-3">
            <h4 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-600" /> GPS Coordinates
            </h4>
            <div className="bg-gray-50 p-3 rounded-md space-y-2">
              <div className="text-sm flex justify-between items-center">
                <span>Clock-in Location</span>
                {mapIn ? <a href={mapIn} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs font-bold">Google Maps</a> : <span className="text-gray-400 text-xs">N/A</span>}
              </div>
              <div className="text-sm flex justify-between items-center border-t pt-2">
                <span>Clock-out Location</span>
                {mapOut ? <a href={mapOut} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs font-bold">Google Maps</a> : <span className="text-gray-400 text-xs">N/A</span>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// User Combobox Filter
// ─────────────────────────────────────────────
function UserCombobox({ users, selectedUserId, onSelect }) {
  const [open, setOpen] = useState(false);

  const selectedUser = users.find(u => u.id === selectedUserId);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-[240px] justify-between font-normal"
        >
          {selectedUser ? selectedUser.username : "All Employees"}
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0">
        <Command>
          <CommandInput placeholder="Search employee..." />
          <CommandList>
            <CommandEmpty>No employee found.</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="all"
                onSelect={() => {
                  onSelect(null);
                  setOpen(false);
                }}
              >
                <Check
                  className={`mr-2 h-4 w-4 ${!selectedUserId ? "opacity-100" : "opacity-0"}`}
                />
                All Employees
              </CommandItem>
              {users.map((user) => (
                <CommandItem
                  key={user.id}
                  value={`${user.id}-${user.username}`}
                  onSelect={() => {
                    onSelect(user.id);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={`mr-2 h-4 w-4 ${selectedUserId === user.id ? "opacity-100" : "opacity-0"}`}
                  />
                  {user.username}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ─────────────────────────────────────────────
// Date Range Picker
// ─────────────────────────────────────────────
function DateRangePicker({ startDate, endDate, onStartDateChange, onEndDateChange }) {
  const [startOpen, setStartOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <Popover open={startOpen} onOpenChange={setStartOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-[160px] justify-start text-left font-normal">
            <CalendarIcon className="mr-2 h-4 w-4" />
            {startDate ? fmtDate(startDate) : "Start Date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={startDate}
            onSelect={(date) => {
              onStartDateChange(date);
              setStartOpen(false);
            }}
            initialFocus
          />
        </PopoverContent>
      </Popover>

      <span className="text-gray-500">to</span>

      <Popover open={endOpen} onOpenChange={setEndOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-[160px] justify-start text-left font-normal">
            <CalendarIcon className="mr-2 h-4 w-4" />
            {endDate ? fmtDate(endDate) : "End Date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={endDate}
            onSelect={(date) => {
              onEndDateChange(date);
              setEndOpen(false);
            }}
            initialFocus
          />
        </PopoverContent>
      </Popover>

      {(startDate || endDate) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            onStartDateChange(null);
            onEndDateChange(null);
          }}
          className="h-9 px-2"
        >
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────
export default function AttendanceRecordsTab() {
  const auth = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedRow, setSelectedRow] = useState(null);
  
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${BASE_URL}/get_users.php`, { 
        headers: { ...auth.authHeaders } 
      });
      const data = await res.json();
      setUsers(data.users || []);
    } catch (e) {
      console.error("Failed to fetch users:", e);
    }
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      
      if (selectedUserId) {
        params.append('user_id', selectedUserId);
      }
      
      if (startDate) {
        params.append('start_date', formatDateToISO(startDate));
      }
      
      if (endDate) {
        params.append('end_date', formatDateToISO(endDate));
      }

      const url = `${BASE_URL}/attendance_report.php${params.toString() ? `?${params.toString()}` : ''}`;
      
      const res = await fetch(url, { 
        headers: { ...auth.authHeaders } 
      });
      const data = await res.json();
      setRows(data.success ? data.data || [] : []);
    } catch (e) {
      console.error(e);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    fetchReport();
  }, [selectedUserId, startDate, endDate]);

  const activeFiltersCount = [selectedUserId, startDate, endDate].filter(Boolean).length;

  return (
    <>
      {selectedRow && <AttendanceDetailModal row={selectedRow} onClose={() => setSelectedRow(null)} />}

      {/* Filters Section */}
      <div className="border-t pt-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Filter className="h-4 w-4 text-gray-600" />
            <h3 className="text-sm font-semibold text-gray-900">Filters</h3>
            {activeFiltersCount > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                {activeFiltersCount} active
              </span>
            )}
          </div>
          <Button onClick={fetchReport} variant="outline" size="sm" disabled={loading}>
            <RefreshCcw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </Button>
        </div>
        
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Employee</label>
            <UserCombobox
              users={users}
              selectedUserId={selectedUserId}
              onSelect={setSelectedUserId}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1.5">Date Range</label>
            <DateRangePicker
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={setStartDate}
              onEndDateChange={setEndDate}
            />
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-gray-600">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-700 border-r-transparent mb-4" />
            <p>Fetching records...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-gray-50/50">
                  <TableHead className="font-bold text-gray-900 px-6 py-4">Employee</TableHead>
                  <TableHead className="font-bold text-gray-900">Date</TableHead>
                  <TableHead className="font-bold text-gray-900">Clock In</TableHead>
                  <TableHead className="font-bold text-gray-900">Clock Out</TableHead>
                  <TableHead className="font-bold text-gray-900">Duration</TableHead>
                  <TableHead className="font-bold text-gray-900">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-gray-500">
                      <FileText className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                      <p>No records found matching your filters.</p>
                      {activeFiltersCount > 0 && (
                        <p className="text-sm text-gray-400 mt-2">Try adjusting your filters</p>
                      )}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((r) => (
                    <TableRow
                      key={r.attendance_id}
                      onClick={() => setSelectedRow(r)}
                      className="hover:bg-gray-50/80 transition-colors cursor-pointer"
                    >
                      <TableCell className="font-semibold text-gray-900 px-6 py-4">{r.username}</TableCell>
                      <TableCell className="text-gray-700">{fmtDate(r.clock_in)}</TableCell>
                      <TableCell className="text-gray-700 font-medium">{fmtTime(r.clock_in)}</TableCell>
                      <TableCell className="text-gray-700">{fmtTime(r.clock_out)}</TableCell>
                      <TableCell className="text-gray-700 font-medium">{fmtDuration(r.duration_minutes)}</TableCell>
                      <TableCell><StatusBadge status={r.status} /></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Results Summary */}
      {!loading && rows.length > 0 && (
        <div className="text-sm text-gray-600 text-center">
          Showing {rows.length} record{rows.length !== 1 ? 's' : ''}
          {activeFiltersCount > 0 && ' (filtered)'}
        </div>
      )}
    </>
  );
}