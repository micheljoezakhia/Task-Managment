import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Plus, X, Filter, Calendar, User, List, LayoutList } from "lucide-react";
import AddProcurement from "./AddProcurement";
import ProcurementsList from "./ProcurementsList";

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";

import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/shadcn_components/popover";

import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
} from "@/components/ui/shadcn_components/command";

import { Input } from "@/components/ui/shadcn_components/input";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function ProcurementPanel() {
  const [openAdd, setOpenAdd] = useState(false);
  const [refreshFlag, setRefreshFlag] = useState(0);

  /* ================= VIEW MODE ================= */
  const [viewMode, setViewMode] = useState("list"); // "list" | "expanded"

  /* ================= FILTER STATE ================= */
  const [status, setStatus] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [username, setUsername] = useState("");
  const [untilDate, setUntilDate] = useState("");

  const hasActiveFilters =
    status || supplierId || projectId || username || untilDate;

  const clearFilters = () => {
    setStatus("");
    setSupplierId("");
    setProjectId("");
    setUsername("");
    setUntilDate("");
  };

  /* ================= FILTER DATA ================= */
  const [suppliers, setSuppliers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [projectOpen, setProjectOpen] = useState(false);

  useEffect(() => {
    fetch(`${BASE_URL}/get_suppliers.php`)
      .then((r) => r.json())
      .then((d) => d?.data && setSuppliers(d.data));

    fetch(`${BASE_URL}/get_projects.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAdmin: true }),
    })
      .then((r) => r.json())
      .then((d) => Array.isArray(d.projects) && setProjects(d.projects));
  }, []);

  const triggerRefresh = () => setRefreshFlag((f) => f + 1);

  return (
    <div className="space-y-6 p-6">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">Procurements</h1>
          <p className="text-sm text-muted-foreground">
            Manage procurement requests and orders
          </p>
        </div>

        {/* View toggle */}
        <div className="flex gap-2">
          <Button
            size="sm"
            variant={viewMode === "list" ? "default" : "outline"}
            onClick={() => setViewMode("list")}
            className="gap-2"
          >
            <List size={16} />
            List
          </Button>
          <Button
            size="sm"
            variant={viewMode === "expanded" ? "default" : "outline"}
            onClick={() => setViewMode("expanded")}
            className="gap-2"
          >
            <LayoutList size={16} />
            Expanded
          </Button>
        </div>
      </div>

      {/* FILTERS */}
      <div className="border rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <span className="font-medium">Filters</span>
          </div>
          {hasActiveFilters && (
            <Button size="sm" variant="ghost" onClick={clearFilters} className="gap-2">
              <X size={14} />
              Clear All
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {/* STATUS */}
          <Select
            value={status || "ALL"}
            onValueChange={(v) => setStatus(v === "ALL" ? "" : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="delivered">Delivered</SelectItem>
              <SelectItem value="cancelled">Cancelled</SelectItem>
            </SelectContent>
          </Select>

          {/* SUPPLIER */}
          <Popover open={supplierOpen} onOpenChange={setSupplierOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="justify-between">
                {supplierId
                  ? suppliers.find((s) => s.id == supplierId)?.name
                  : "Supplier"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[260px] p-0">
              <Command>
                <CommandInput placeholder="Search supplier..." />
                <CommandList>
                  <CommandEmpty>No suppliers found</CommandEmpty>
                  {suppliers.map((s) => (
                    <CommandItem
                      key={s.id}
                      onSelect={() => {
                        setSupplierId(String(s.id));
                        setSupplierOpen(false);
                      }}
                    >
                      {s.name}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {/* PROJECT */}
          <Popover open={projectOpen} onOpenChange={setProjectOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="justify-between">
                {projectId
                  ? projects.find((p) => p.id == projectId)?.name
                  : "Project"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[260px] p-0">
              <Command>
                <CommandInput placeholder="Search project..." />
                <CommandList>
                  <CommandEmpty>No projects found</CommandEmpty>
                  {projects.map((p) => (
                    <CommandItem
                      key={p.id}
                      onSelect={() => {
                        setProjectId(String(p.id));
                        setProjectOpen(false);
                      }}
                    >
                      {p.name}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          {/* USER */}
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="User"
              className="pl-10"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          {/* DATE */}
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="date"
              className="pl-10"
              value={untilDate}
              onChange={(e) => setUntilDate(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* ADD PROCUREMENT */}
      <Button
        onClick={() => setOpenAdd(!openAdd)}
        variant={openAdd ? "outline" : "default"}
        className="gap-2"
      >
        {openAdd ? <X size={16} /> : <Plus size={16} />}
        {openAdd ? "Close" : "Add Procurement"}
      </Button>

      {openAdd && (
        <div className="border rounded-lg p-6 bg-muted/50">
          <AddProcurement
            onCreated={() => {
              triggerRefresh();
              setOpenAdd(false);
            }}
          />
        </div>
      )}

      {/* LIST */}
      <ProcurementsList
        key={refreshFlag}
        filters={{ status, supplierId, projectId, username, untilDate }}
        viewMode={viewMode}
      />
    </div>
  );
}