import React, { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function LogisticsBookingsPage() {
  const [rows, setRows] = useState([]);
  const [cars, setCars] = useState([]); // from car.php (array of cars)
  const [loading, setLoading] = useState(false);

  const [edit, setEdit] = useState(null);
  const [editCar, setEditCar] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");

  // Build quick lookup map: carId -> "Name (Brand)"
  const carLabelById = useMemo(() => {
    const map = {};
    for (const c of cars) {
      const id = String(c.id);
      const name = c.name || "";
      const brand = c.brand || "";
      map[id] = brand ? `${name} (${brand})` : name || id;
    }
    return map;
  }, [cars]);

  async function load() {
    setLoading(true);
    try {
      const [pendingRes, carsRes] = await Promise.all([
        fetch(`${BASE_URL}/car_orders_pending.php`),
        fetch(`${BASE_URL}/car.php`),
      ]);
      const pending = await pendingRes.json();
      const carsData = await carsRes.json();
      setRows(Array.isArray(pending?.rows) ? pending.rows : []);
      setCars(Array.isArray(carsData) ? carsData : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function openEdit(b) {
    setEdit(b);
    setEditCar(String(b.car_id ?? "")); // keep as string for <select>
    setEditStart(b.start_date);
    setEditEnd(b.end_date);
  }

  async function approve(id) {
    try {
      await fetch(`${BASE_URL}/update_car_booking.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "approve" }),
      }).then((r) => r.json());
      await load();
    } catch (e) {
      console.error(e);
    }
  }

  async function cancel(id) {
    try {
      await fetch(`${BASE_URL}/update_car_booking.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action: "cancel" }),
      }).then((r) => r.json());
      await load();
    } catch (e) {
      console.error(e);
    }
  }

  async function saveEdit() {
    if (!edit) return;
    try {
      await fetch(`${BASE_URL}/update_car_booking.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: edit.id,
          action: "approve_with_changes",
          car_id: editCar ? Number(editCar) : null,
          startDate: editStart,
          endDate: editEnd,
        }),
      }).then((r) => r.json());
      setEdit(null);
      await load();
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Logistics — Pending Car Bookings
          </h1>
          <p className="text-sm text-slate-500">
            Review, edit, approve, or cancel incoming car booking requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={load} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>

      {/* Table Container */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Subtle loading overlay */}
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/60 backdrop-blur-sm">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-transparent" />
          </div>
        )}

        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur">
              <tr className="text-left text-slate-600">
                <Th>#</Th>
                <Th>Project</Th>
                <Th>Requester</Th>
                <Th>Driver</Th>
                <Th>Car</Th>
                <Th>Start</Th>
                <Th>End</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {rows.map((r, idx) => {
                const carIdStr = String(r.car_id ?? "");
                const niceName =
                  r.car_name || carLabelById[carIdStr] || r.car_id;

                return (
                  <tr
                    key={r.id}
                    className={idx % 2 ? "bg-slate-50/40" : "bg-white"}
                  >
                    <Td className="font-mono text-[12px] text-slate-700">
                      {r.id}
                    </Td>
                    <Td className="max-w-[220px] truncate" title={r.project}>
                      <span className="font-medium text-slate-900">
                        {r.project}
                      </span>
                    </Td>
                    <Td className="text-slate-700">{r.username}</Td>
                    <Td className="text-slate-700">
                      {r.driver_name || "—"}
                    </Td>
                    <Td className="max-w-[220px] truncate" title={niceName}>
                      {niceName}
                    </Td>
                    <Td className="font-mono text-[12px] text-slate-700">
                      {r.start_date}
                    </Td>
                    <Td className="font-mono text-[12px] text-slate-700">
                      {r.end_date}
                    </Td>
                    <Td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button size="sm" onClick={() => approve(r.id)}>
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openEdit(r)}
                        >
                          Edit &amp; Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => cancel(r.id)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </Td>
                  </tr>
                );
              })}

              {!rows.length && !loading && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    <div className="mx-auto mb-2 h-10 w-10 rounded-full bg-slate-100" />
                    <div className="text-sm">
                      No pending bookings at the moment.
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!edit} onOpenChange={() => setEdit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              Edit booking
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Car */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-600">
                Car
              </label>
              <select
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none ring-offset-2 focus:ring-2 focus:ring-slate-300"
                value={editCar}
                onChange={(e) => setEditCar(e.target.value)}
              >
                <option value="">— keep current —</option>
                {cars.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.brand ? `${c.name} (${c.brand})` : c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600">
                  Start date
                </label>
                <Input
                  type="date"
                  value={editStart}
                  onChange={(e) => setEditStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600">
                  End date
                </label>
                <Input
                  type="date"
                  value={editEnd}
                  onChange={(e) => setEditEnd(e.target.value)}
                />
              </div>
            </div>

            {/* Read-only context (booking ID & requester) */}
            {edit && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <div>
                    <span className="text-slate-500">Booking ID:</span>{" "}
                    <span className="font-mono">{edit.id}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Requester:</span>{" "}
                    <span className="font-medium">{edit.username}</span>
                  </div>
                  <div className="truncate">
                    <span className="text-slate-500">Project:</span>{" "}
                    <span title={edit.project}>{edit.project}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEdit(null)}>
              Close
            </Button>
            <Button onClick={saveEdit}>Save &amp; Approve</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ——— tiny helpers for consistent table padding/weight ——— */
function Th({ children, className = "" }) {
  return (
    <th
      className={
        "px-4 py-2 text-xs font-medium uppercase tracking-wide " + className
      }
    >
      {children}
    </th>
  );
}

function Td({ children, className = "" }) {
  return <td className={"px-4 py-3 align-middle " + className}>{children}</td>;
}
