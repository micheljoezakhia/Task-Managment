import React, { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import { Label } from "../shadcn_components/label";
import { Calendar, Package, CheckCircle } from "lucide-react";
import { toast } from "sonner";
import ProductPicker from "./ProductPicker";
import SupplierSelect from "./SupplierSelect";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "../shadcn_components/popover";

import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
} from "../shadcn_components/command";

import { Check, ChevronsUpDown, Briefcase } from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AddProcurement({
  onCreated,
  onUpdated,
  mode = "create", // "create" | "edit"
  procurementId = null,
  initialData = null,
  hideHeader = false,
}) {
  const { userId } = useAuth();
  const [products, setProducts] = useState([]);
  const [items, setItems] = useState([]);
  const [expectedDate, setExpectedDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [suppliers, setSuppliers] = useState([]);
  const [supplierId, setSupplierId] = useState("");
  const [projects, setProjects] = useState([]);
  const [projectId, setProjectId] = useState(null);
  const [projectOpen, setProjectOpen] = useState(false);

  useEffect(() => {
    if (mode !== "edit" || !initialData) return;

    setSupplierId(String(initialData.supplier_id ?? ""));
    setExpectedDate(initialData.expected_date ?? "");
    setProjectId(initialData.project_id ?? null);

    const initItems = Array.isArray(initialData.items)
      ? initialData.items.map((it) => ({
          product_id: Number(it.product_id),
          qty: Number(it.ordered_qty ?? it.qty ?? 0),
          notes: it.notes ?? null,
          project_id: it.project_id ?? null, // 🔑 NEW: Load item-level project
        }))
      : [];

    setItems(initItems);
  }, [mode, initialData]);

  useEffect(() => {
    fetch(`${BASE_URL}/get_projects.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        isAdmin: true, // procurement creation is admin-side
      }),
    })
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data.projects)) {
          setProjects(data.projects);
        }
      })
      .catch(() => console.error("Failed to fetch projects"));
  }, []);

  // Fetch products for picker
  useEffect(() => {
    fetch(`${BASE_URL}/get_products.php`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setProducts(data);
      })
      .catch(() => console.error("Failed to fetch products"));
  }, []);

  const handleSubmit = async () => {
    if (!supplierId || !expectedDate || items.length === 0) {
      toast.error("Please select a supplier, delivery date, and add at least one product.");
      return;
    }

    setLoading(true);

    try {
      const endpoint =
        mode === "edit" ? "edit_procurement.php" : "create_procurement.php";

      const res = await fetch(`${BASE_URL}/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(mode === "edit" ? { procurement_id: Number(procurementId) } : {}),
          user_id: userId,
          supplier_id: Number(supplierId),
          project_id: projectId, // procurement-level (legacy/optional)
          expected_date: expectedDate,
          items: items.map((i) => ({
            product_id: i.product_id,
            qty: i.qty,
            notes: i.notes || null,
            project_id: i.project_id || null, // 🔑 NEW: Send item-level project
          })),
        }),
      });
      const data = await res.json();

      if (data.success) {
        toast.success(
          mode === "edit"
            ? "Procurement updated successfully!"
            : "Procurement created successfully!"
        );

        if (mode === "edit") {
          onUpdated?.();
        } else {
          setItems([]);
          setExpectedDate("");
          setSupplierId("");
          setProjectId(null);
          onCreated?.();
        }
      } else {
        toast.error(data.error || "Failed to create procurement.");
      }
    } catch (err) {
      toast.error("Failed to create procurement: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch(`${BASE_URL}/get_suppliers.php`)
      .then(res => res.json())
      .then(data => {
        if (data.success && Array.isArray(data.data)) {
          setSuppliers(data.data);
        }
      })
      .catch(() => console.error("Failed to fetch suppliers"));
  }, []);

  return (
    <div
      className={
        mode === "edit"
          ? "space-y-6 p-6 max-h-[75vh] overflow-y-auto"
          : "space-y-6 p-6"
      }
    >
      {/* HEADER */}
      {!hideHeader && (
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">
            {mode === "edit" ? "Edit Procurement" : "Create Procurement"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {mode === "edit"
              ? "Edit supplier, project, products, quantities, and notes"
              : "Add products and expected delivery date"}
          </p>
        </div>
      )}
      {/* FORM */}
      <div className="space-y-6">
        {/* Supplier */}
        <div className="space-y-3 max-w-xs">
          <Label className="text-sm font-medium">
            Supplier
          </Label>

          <SupplierSelect
            suppliers={suppliers}
            value={supplierId}
            onChange={setSupplierId}
            onAddSupplier={() => {
              toast.info("Open add product button in (Products tab) and add supplier from there");
            }}
          />
        </div>
        {/* Project (Optional) - Procurement Level */}
        <div className="space-y-3 max-w-xs">
          <Label className="text-sm font-medium flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-muted-foreground" />
            Default Project (Optional)
          </Label>

          <Popover open={projectOpen} onOpenChange={setProjectOpen} modal={true}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                className="w-full justify-between"
              >
                {projectId
                  ? projects.find(p => p.id === projectId)?.name
                  : "No project selected"}
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>

            <PopoverContent 
              className="w-[300px] p-0" 
              sideOffset={5}
              align="start"
              style={{ zIndex: 9999 }}
            >
              <Command>
                <CommandInput placeholder="Search project..." className="h-9" />
                <CommandList className="max-h-[200px]">
                  <CommandEmpty>No projects found.</CommandEmpty>

                  {/* Clear selection */}
                  <CommandItem
                    value="no-project"
                    onSelect={() => {
                      setProjectId(null);
                      setProjectOpen(false);
                    }}
                    className="cursor-pointer hover:bg-slate-100"
                  >
                    <Check
                      className={`mr-2 h-4 w-4 ${
                        projectId === null ? "opacity-100" : "opacity-0"
                      }`}
                    />
                    No project
                  </CommandItem>

                  {projects.map(project => (
                    <CommandItem
                      key={project.id}
                      value={project.name}
                      onSelect={() => {
                        setProjectId(project.id);
                        setProjectOpen(false);
                      }}
                      className="cursor-pointer hover:bg-slate-100"
                    >
                      <Check
                        className={`mr-2 h-4 w-4 ${
                          projectId === project.id ? "opacity-100" : "opacity-0"
                        }`}
                      />
                      {project.name}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <p className="text-xs text-muted-foreground">
            Each product can have its own project below
          </p>
        </div>

        {/* Expected Delivery Date */}
        <div className="space-y-3">
          <Label className="text-sm font-medium flex items-center gap-2">
            <Calendar className="w-4 h-4 text-muted-foreground" />
            Expected Delivery Date
          </Label>
          <Input
            type="date"
            value={expectedDate}
            onChange={(e) => setExpectedDate(e.target.value)}
            className="max-w-xs"
          />
        </div>

        {/* Product Picker */}
        <div className="space-y-3">
          <Label className="text-sm font-medium flex items-center gap-2">
            <Package className="w-4 h-4 text-muted-foreground" />
            Products
          </Label>
          <ProductPicker
            selectedItems={items}
            onChange={setItems}
            products={products}
            projects={projects} 
          />
        </div>

        {/* Submit Button */}
        <div className="flex flex-wrap items-center gap-3 pt-4 border-t">
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="gap-2"
          >
            {loading ? (
              "Processing..."
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                {mode === "edit" ? "Update Procurement" : "Create Procurement"}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}