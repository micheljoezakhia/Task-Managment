import React, { useEffect, useMemo, useState, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  CheckCircle2,
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  Check,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

/* ======================================================
   SEARCHABLE DROPDOWN (UI STANDARD)
====================================================== */
function SearchableDropdown({
  items,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  getItemValue,
  getItemLabel,
  renderItem,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    function onClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const filtered = items.filter((i) =>
    getItemLabel(i).toLowerCase().includes(search.toLowerCase())
  );

  const selected = items.find((i) => getItemValue(i) === value);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full h-9 px-3 border rounded-md bg-white flex items-center justify-between text-sm hover:bg-slate-50 focus:outline-none focus:ring-1 focus:ring-slate-400"
      >
        <span className={!selected ? "text-slate-500" : ""}>
          {selected ? getItemLabel(selected) : placeholder}
        </span>
        <ChevronDown className="w-4 h-4 text-slate-500" />
      </button>

      {open && (
        <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg">
          <div className="p-2 border-b">
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-8 px-2 text-sm border rounded focus:outline-none focus:ring-1 focus:ring-slate-400"
            />
          </div>

          <div className="max-h-60 overflow-y-auto">
            {filtered.length === 0 && (
              <div className="p-3 text-sm text-slate-500 text-center">
                No results found
              </div>
            )}

            {filtered.map((item) => {
              const val = getItemValue(item);
              const isSelected = val === value;

              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    onChange(val);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={`w-full px-3 py-2 text-sm text-left flex items-center justify-between hover:bg-slate-100 ${
                    isSelected ? "bg-slate-50" : ""
                  }`}
                >
                  <span>
                    {renderItem ? renderItem(item) : getItemLabel(item)}
                  </span>
                  {isSelected && (
                    <Check className="w-4 h-4 text-slate-900" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ======================================================
   MAIN COMPONENT
====================================================== */
export default function BookingDialog({
  open,
  onClose,
  car,
  project: presetProject,
  task,
}) {
  const { t } = useTranslation();
  const { username } = useAuth();

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);
  const [error, setError] = useState(null);

  const [drivers, setDrivers] = useState([]);
  const [driverId, setDriverId] = useState("");

  const [projects, setProjects] = useState([]);
  const [project, setProject] = useState(presetProject ?? null);

  const [cars, setCars] = useState([]);
  const [carId, setCarId] = useState("");

  /* ================= LOAD DATA ================= */
  useEffect(() => {
    if (!open) return;

    fetch(`${BASE_URL}/get_drivers.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId: 8 }),
    })
      .then((r) => r.json())
      .then((d) => setDrivers(Array.isArray(d?.drivers) ? d.drivers : []))
      .catch(console.error);
  }, [open]);

  useEffect(() => {
    if (!open || car?.id) return;
    fetch(`${BASE_URL}/car.php`)
      .then((r) => r.json())
      .then((d) => setCars(Array.isArray(d) ? d : []))
      .catch(console.error);
  }, [open, car?.id]);

  useEffect(() => {
    if (!open) return;
    if (presetProject) return setProject(presetProject);
    if (task?.project_id && task?.project_name)
      return setProject({ id: task.project_id, name: task.project_name });

    fetch(`${BASE_URL}/get_projects.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAdmin: true }),
    })
      .then((r) => r.json())
      .then((d) =>
        setProjects(Array.isArray(d?.projects) ? d.projects : [])
      )
      .catch(console.error);
  }, [open, presetProject, task]);

  /* ================= VALIDATION ================= */
  const today = new Date().toISOString().slice(0, 10);
  const taskStart = task?.start_date || "";
  const taskDue = task?.due_date || "";

  const minStart = taskStart && taskStart > today ? taskStart : today;
  const maxEnd = taskDue || undefined;

  const isValid = useMemo(() => {
    setError(null);
    const chosenCarId = car?.id || carId;
    if (!chosenCarId || !project?.name || !startDate || !endDate) return false;
    if (endDate < startDate) return setError(t("End date must be after start date.")), false;
    if (taskStart && startDate < taskStart) return setError(t("Start date must be on/after task start date.")), false;
    if (taskDue && endDate > taskDue) return setError(t("End date must be on/before task due date.")), false;
    return true;
  }, [car?.id, carId, project, startDate, endDate, t, taskStart, taskDue]);

  /* ================= ACTIONS ================= */
  async function handleCheck() {
    if (!isValid) return;
    setChecking(true);
    setCheckResult(null);
    try {
      const res = await fetch(`${BASE_URL}/car_booking_check.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          car_id: car?.id || Number(carId),
          startDate,
          endDate,
        }),
      });
      setCheckResult(await res.json());
    } catch {
      setError("Check failed");
    } finally {
      setChecking(false);
    }
  }

  async function handleSubmit() {
    if (!isValid) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${BASE_URL}/new_car_booking.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          car_id: car?.id || Number(carId),
          project: project.name,
          startDate,
          endDate,
          username,
          status: "Pending",
          driver_id: driverId ? Number(driverId) : null,
          task_id: task?.id ?? null,
        }),
      });
      const data = await res.json();
      if (data.status === "success") onClose();
      else setError(data.message || t("Booking failed"));
    } catch {
      setError(t("Network error"));
    } finally {
      setSubmitting(false);
    }
  }

  /* ================= UI ================= */
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md rounded-2xl p-6">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {t("book_car_label")}{" "}
            <span className="text-primary">{car?.name || ""}</span>
          </DialogTitle>
          <DialogDescription>
            {t("choose_start_and_end")} <strong>{t("date")}</strong>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {!car?.id && (
            <SearchableDropdown
              items={cars}
              value={carId}
              onChange={setCarId}
              placeholder={t("Select a car")}
              searchPlaceholder={t("Search cars...")}
              getItemValue={(c) => String(c.id)}
              getItemLabel={(c) =>
                `${c.name || `#${c.id}`}${c.brand ? ` • ${c.brand}` : ""}`
              }
            />
          )}

          {!presetProject && !task?.id && (
            <SearchableDropdown
              items={projects}
              value={project?.id ? String(project.id) : ""}
              onChange={(id) =>
                setProject(projects.find((p) => String(p.id) === id) || null)
              }
              placeholder={t("Select a project")}
              searchPlaceholder={t("Search projects...")}
              getItemValue={(p) => String(p.id)}
              getItemLabel={(p) => p.name}
            />
          )}

          <SearchableDropdown
            items={drivers}
            value={driverId}
            onChange={setDriverId}
            placeholder={t("No driver assigned")}
            searchPlaceholder={t("Search drivers...")}
            getItemValue={(d) => String(d.id)}
            getItemLabel={(d) => d.username}
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              className="h-9 border rounded-md px-3"
              value={startDate}
              min={minStart}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <input
              type="date"
              className="h-9 border rounded-md px-3"
              value={endDate}
              min={startDate || minStart}
              max={maxEnd}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 text-red-600 text-sm">
              <AlertTriangle className="w-4 h-4" /> {error}
            </div>
          )}
          {checkResult?.status === "ok" && (
            <div className="flex items-center gap-2 text-green-600 text-sm">
              <CheckCircle2 className="w-4 h-4" /> {t("Car is available.")}
            </div>
          )}

          <div className="flex items-start gap-2 text-xs text-muted-foreground">
            <CalendarClock className="w-4 h-4 mt-0.5" />
            {t("Your request will be submitted as Pending for Logistics approval.")}
          </div>
        </div>

        <DialogFooter className="mt-6 gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button variant="secondary" onClick={handleCheck} disabled={!isValid || checking}>
            {checking ? t("Checking...") : t("Check")}
          </Button>
          <Button onClick={handleSubmit} disabled={!isValid || submitting}>
            {submitting ? t("Submitting...") : t("Submit for approval")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
