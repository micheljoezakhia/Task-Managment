import React, { useEffect, useMemo, useState } from "react";
import { Car, Plus, Pencil, Save, X, Trash2, RefreshCcw, Search } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/shadcn_components/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

const VEHICLE_TYPES = ["SMALL", "FIVE-SEATER", "VAN", "TRUCK"];
const NONE_VALUE = "__NONE__"; // Special value to represent "no selection"

function emptyCarForm() {
  return { name: "", brand: "", type: "", year: "", number: "", vehicle_type: "" };
}

export default function AdminCars() {
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [vehicleTypeFilter, setVehicleTypeFilter] = useState("ALL");

  // edit state
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyCarForm());
  const isEditing = editingId !== null;

  // add dialog
  const [openAdd, setOpenAdd] = useState(false);
  const [addForm, setAddForm] = useState(emptyCarForm());
  const [saving, setSaving] = useState(false);

  // delete confirm
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filteredCars = useMemo(() => {
    const s = search.trim().toLowerCase();
    return cars.filter((c) => {
      const matchesSearch =
        !s ||
        `${c.name ?? ""} ${c.brand ?? ""} ${c.type ?? ""} ${c.year ?? ""} ${c.number ?? ""}`
          .toLowerCase()
          .includes(s);

      const matchesType =
        vehicleTypeFilter === "ALL" ||
        (c.vehicle_type || "") === vehicleTypeFilter;

      return matchesSearch && matchesType;
    });
  }, [cars, search, vehicleTypeFilter]);

  async function fetchCars(showToast = false) {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/admin_cars.php`);
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to load cars");
      setCars(data.cars || []);
      if (showToast) toast.success("Cars refreshed");
    } catch (err) {
      toast.error(err?.message || "Network error loading cars");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchCars(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function startEdit(car) {
    setEditingId(car.id);
    setEditForm({
      name: car.name ?? "",
      brand: car.brand ?? "",
      type: car.type ?? "",
      year: car.year ?? "",
      number: car.number ?? "",
      vehicle_type: car.vehicle_type ?? "",
    });
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm(emptyCarForm());
  }

  function normalizePayload(form) {
    // Convert empty strings to null, convert numeric fields, keep vehicle_type empty => null
    const payload = {
      name: (form.name || "").trim(),
      brand: (form.brand || "").trim() || null,
      type: (form.type || "").trim() || null,
      year: form.year === "" ? null : Number(form.year),
      number: form.number === "" ? null : Number(form.number),
      vehicle_type: (form.vehicle_type || "").trim() || null,
    };
    return payload;
  }

  async function saveEdit() {
    if (!editingId) return;

    const payload = normalizePayload(editForm);
    if (!payload.name) {
      toast.error("Car name is required");
      return;
    }
    if (payload.year !== null && Number.isNaN(payload.year)) {
      toast.error("Year must be a number");
      return;
    }
    if (payload.number !== null && Number.isNaN(payload.number)) {
      toast.error("Number must be a number");
      return;
    }

    setSaving(true);
    const tId = toast.loading("Saving changes...");
    try {
      const res = await fetch(`${BASE_URL}/admin_cars.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "edit",
          id: editingId,
          ...payload,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to update car");

      // update local state (no full refetch needed)
      setCars((prev) =>
        prev.map((c) => (c.id === editingId ? { ...c, ...payload } : c))
      );

      toast.success("Car updated", { id: tId });
      cancelEdit();
    } catch (err) {
      toast.error(err?.message || "Network error updating car", { id: tId });
    } finally {
      setSaving(false);
    }
  }

  async function addCar() {
    const payload = normalizePayload(addForm);
    if (!payload.name) {
      toast.error("Car name is required");
      return;
    }
    if (payload.year !== null && Number.isNaN(payload.year)) {
      toast.error("Year must be a number");
      return;
    }
    if (payload.number !== null && Number.isNaN(payload.number)) {
      toast.error("Number must be a number");
      return;
    }

    setSaving(true);
    const tId = toast.loading("Adding car...");
    try {
      const res = await fetch(`${BASE_URL}/admin_cars.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", ...payload }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to add car");

      const newCar = {
        id: data.id,
        ...payload,
      };

      setCars((prev) => [newCar, ...prev]);
      setAddForm(emptyCarForm());
      setOpenAdd(false);
      toast.success("Car added successfully", { id: tId });
    } catch (err) {
      toast.error(err?.message || "Network error adding car", { id: tId });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget?.id) return;

    setSaving(true);
    const tId = toast.loading("Deleting car...");
    try {
      const res = await fetch(`${BASE_URL}/admin_cars.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", id: deleteTarget.id }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Failed to delete car");

      setCars((prev) => prev.filter((c) => c.id !== deleteTarget.id));
      toast.success("Car deleted", { id: tId });
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err?.message || "Network error deleting car", { id: tId });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start sm:items-center justify-between gap-4 flex-col sm:flex-row">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 flex items-center justify-center shadow-sm">
            <Car className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Cars</h1>
            <p className="text-sm text-slate-500">
              Manage vehicles: add, edit, and delete
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => fetchCars(true)}
            disabled={loading}
          >
            <RefreshCcw className="w-4 h-4 mr-2" />
            Refresh
          </Button>

          <Button onClick={() => setOpenAdd(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Car
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border rounded-xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="relative md:w-[420px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, brand, type, year, number..."
              className="pl-9"
            />
          </div>

          <div className="flex items-center gap-2">
            <Select
              value={vehicleTypeFilter}
              onValueChange={setVehicleTypeFilter}
            >
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Vehicle type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All vehicle types</SelectItem>
                {VEHICLE_TYPES.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(search || vehicleTypeFilter !== "ALL") && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setVehicleTypeFilter("ALL");
                  toast.success("Filters cleared");
                }}
              >
                <X className="w-4 h-4 mr-2" />
                Clear
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border rounded-xl shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Brand</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="w-[120px]">Year</TableHead>
              <TableHead className="w-[140px]">Number</TableHead>
              <TableHead className="w-[180px]">Vehicle Type</TableHead>
              <TableHead className="w-[210px] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                  Loading cars...
                </TableCell>
              </TableRow>
            ) : filteredCars.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                  No cars found
                </TableCell>
              </TableRow>
            ) : (
              filteredCars.map((car) => {
                const rowEditing = editingId === car.id;

                return (
                  <TableRow key={car.id} className={rowEditing ? "bg-emerald-50/40" : ""}>

                    <TableCell>
                      {rowEditing ? (
                        <Input
                          value={editForm.name}
                          onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
                        />
                      ) : (
                        <span className="font-medium text-slate-900">{car.name}</span>
                      )}
                    </TableCell>

                    <TableCell>
                      {rowEditing ? (
                        <Input
                          value={editForm.brand}
                          onChange={(e) => setEditForm((p) => ({ ...p, brand: e.target.value }))}
                        />
                      ) : (
                        <span className="text-slate-700">{car.brand || "—"}</span>
                      )}
                    </TableCell>

                    <TableCell>
                      {rowEditing ? (
                        <Input
                          value={editForm.type}
                          onChange={(e) => setEditForm((p) => ({ ...p, type: e.target.value }))}
                        />
                      ) : (
                        <span className="text-slate-700">{car.type || "—"}</span>
                      )}
                    </TableCell>

                    <TableCell>
                      {rowEditing ? (
                        <Input
                          type="number"
                          value={editForm.year}
                          onChange={(e) => setEditForm((p) => ({ ...p, year: e.target.value }))}
                        />
                      ) : (
                        <span className="text-slate-700">{car.year || "—"}</span>
                      )}
                    </TableCell>

                    <TableCell>
                      {rowEditing ? (
                        <Input
                          type="number"
                          value={editForm.number}
                          onChange={(e) => setEditForm((p) => ({ ...p, number: e.target.value }))}
                        />
                      ) : (
                        <span className="text-slate-700">{car.number || "—"}</span>
                      )}
                    </TableCell>

                    <TableCell>
                      {rowEditing ? (
                        <Select
                          value={editForm.vehicle_type || NONE_VALUE}
                          onValueChange={(v) => setEditForm((p) => ({ 
                            ...p, 
                            vehicle_type: v === NONE_VALUE ? "" : v 
                          }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={NONE_VALUE}>None</SelectItem>
                            {VEHICLE_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>
                                {t}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-slate-700">{car.vehicle_type || "—"}</span>
                      )}
                    </TableCell>

                    <TableCell className="text-right">
                      {rowEditing ? (
                        <div className="inline-flex gap-2">
                          <Button
                            onClick={saveEdit}
                            disabled={saving}
                          >
                            <Save className="w-4 h-4 mr-2" />
                            Save
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => {
                              cancelEdit();
                              toast.message("Edit cancelled");
                            }}
                            disabled={saving}
                          >
                            <X className="w-4 h-4 mr-2" />
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => startEdit(car)}
                            disabled={isEditing}
                            title={isEditing ? "Finish current edit first" : "Edit"}
                            className="h-7 w-7 p-0"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(car)}
                            disabled={isEditing}
                            title={isEditing ? "Finish current edit first" : "Delete"}
                            className="h-7 w-7 p-0 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Add Dialog */}
      <Dialog open={openAdd} onOpenChange={setOpenAdd}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Add New Car</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-slate-700">Name *</label>
              <Input
                value={addForm.name}
                onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Corolla"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">Brand</label>
              <Input
                value={addForm.brand}
                onChange={(e) => setAddForm((p) => ({ ...p, brand: e.target.value }))}
                placeholder="e.g. Toyota"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">Type</label>
              <Input
                value={addForm.type}
                onChange={(e) => setAddForm((p) => ({ ...p, type: e.target.value }))}
                placeholder="e.g. Sedan"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">Year</label>
              <Input
                type="number"
                value={addForm.year}
                onChange={(e) => setAddForm((p) => ({ ...p, year: e.target.value }))}
                placeholder="e.g. 2022"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-slate-700">Number</label>
              <Input
                type="number"
                value={addForm.number}
                onChange={(e) => setAddForm((p) => ({ ...p, number: e.target.value }))}
                placeholder="e.g. 12345"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-sm font-medium text-slate-700">Vehicle Type</label>
              <Select
                value={addForm.vehicle_type || NONE_VALUE}
                onValueChange={(v) => setAddForm((p) => ({ 
                  ...p, 
                  vehicle_type: v === NONE_VALUE ? "" : v 
                }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select vehicle type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE_VALUE}>None</SelectItem>
                  {VEHICLE_TYPES.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setOpenAdd(false);
                toast.message("Add cancelled");
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={addCar} disabled={saving}>
              <Plus className="w-4 h-4 mr-2" />
              Add Car
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(v) => !v && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Car</DialogTitle>
          </DialogHeader>

          <div className="text-sm text-slate-600">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-slate-900">
              {deleteTarget?.name}
            </span>
            ?
            <div className="mt-2 text-xs text-slate-500">
              If this car is referenced somewhere (bookings/orders), the database may block deletion.
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setDeleteTarget(null);
                toast.message("Delete cancelled");
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete} disabled={saving}>
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}