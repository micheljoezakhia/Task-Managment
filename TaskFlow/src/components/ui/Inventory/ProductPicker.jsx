import React, { useState } from "react";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import { Label } from "../shadcn_components/label";
import { Package, Plus, Trash2, X, Briefcase } from "lucide-react";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../shadcn_components/command";

import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "../shadcn_components/popover";
import { Check, ChevronsUpDown } from "lucide-react";

// 🔑 EXTRACTED COMPONENT - Fixes "more hooks than previous render" error
function ProductItem({ item, index, products, projects, onChange, onRemove }) {
  const [projectPickerOpen, setProjectPickerOpen] = useState(false); // ✅ Hook at top level

  const name = products.find(
    (prod) => Number(prod.id) === Number(item.product_id)
  )?.name;

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-3 space-y-2 hover:shadow-md transition">
      {/* Top Row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 flex-1">
          <div className="p-2 bg-gray-100 rounded-lg">
            <Package className="w-4 h-4 text-gray-700" />
          </div>
          <div className="flex-1">
            <p className="font-medium text-gray-900">{name}</p>
            <div className="flex items-center gap-2 mt-1">
              <Label className="text-xs text-gray-600">Qty</Label>
              <Input
                type="number"
                min={1}
                className="w-24"
                value={item.qty}
                onChange={(e) => {
                  const newQty = Math.max(1, Number(e.target.value) || 1);
                  onChange(index, { ...item, qty: newQty });
                }}
              />
            </div>
          </div>
        </div>

        <Button
          size="sm"
          variant="destructive"
          onClick={() => onRemove(index)}
        >
          <Trash2 size={16} />
        </Button>
      </div>

      {/* 🔑 PROJECT SELECTOR (PER ITEM) */}
      {projects.length > 0 && (
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-gray-600 flex items-center gap-1.5">
            <Briefcase className="w-3 h-3" />
            Project (Optional)
          </Label>
          
          <Popover open={projectPickerOpen} onOpenChange={setProjectPickerOpen} modal={true}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                role="combobox"
                className="w-full justify-between text-sm h-9"
                size="sm"
              >
                {item.project_id
                  ? projects.find(proj => proj.id === item.project_id)?.name
                  : "No project"}
                <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>

            <PopoverContent 
              className="w-[280px] p-0" 
              sideOffset={5}
              align="start"
              style={{ zIndex: 9999 }}
            >
              <Command>
                <CommandInput placeholder="Search project..." className="h-8 text-sm" />
                <CommandList className="max-h-[180px]">
                  <CommandEmpty>No projects found.</CommandEmpty>

                  {/* Clear selection */}
                  <CommandItem
                    value="no-project"
                    onSelect={() => {
                      onChange(index, { ...item, project_id: null });
                      setProjectPickerOpen(false);
                    }}
                    className="cursor-pointer hover:bg-slate-100 text-sm"
                  >
                    <Check
                      className={`mr-2 h-3.5 w-3.5 ${
                        item.project_id === null ? "opacity-100" : "opacity-0"
                      }`}
                    />
                    No project
                  </CommandItem>

                  {projects.map(project => (
                    <CommandItem
                      key={project.id}
                      value={project.name}
                      onSelect={() => {
                        onChange(index, { ...item, project_id: project.id });
                        setProjectPickerOpen(false);
                      }}
                      className="cursor-pointer hover:bg-slate-100 text-sm"
                    >
                      <Check
                        className={`mr-2 h-3.5 w-3.5 ${
                          item.project_id === project.id ? "opacity-100" : "opacity-0"
                        }`}
                      />
                      {project.name}
                    </CommandItem>
                  ))}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      )}

      {/* NOTES */}
      <Input
        placeholder="Notes for this product (optional)"
        value={item.notes || ""}
        className="text-sm"
        onChange={(e) =>
          onChange(index, { ...item, notes: e.target.value })
        }
      />
    </div>
  );
}

export default function ProductPicker({ 
  selectedItems, 
  onChange, 
  products,
  projects = [] // 🔑 Pass projects from parent
}) {
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedSubcategory, setSelectedSubcategory] = useState("");

  const [brandOpen, setBrandOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [subcategoryOpen, setSubcategoryOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);

  const [newProduct, setNewProduct] = useState({
    product_id: "",
    qty: 1,
    notes: "",
    project_id: null, // 🔑 Per-item project
  });
  const [searchTerm, setSearchTerm] = useState("");

  // Unique filter values
  const brands = [...new Set(products.map((p) => p.brand))].filter(Boolean);

  const categories = selectedBrand
    ? [...new Set(products.filter((p) => p.brand === selectedBrand).map((p) => p.category))].filter(Boolean)
    : [];

  const subcategories =
    selectedBrand && selectedCategory
      ? [...new Set(
          products
            .filter((p) => p.brand === selectedBrand && p.category === selectedCategory)
            .map((p) => p.subcategory)
        )].filter(Boolean)
      : [];

  // Apply all product filters
  const filteredProducts = products.filter((p) => {
    return (
      (!selectedBrand || p.brand === selectedBrand) &&
      (!selectedCategory || p.category === selectedCategory) &&
      (!selectedSubcategory || p.subcategory === selectedSubcategory) &&
      (!searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  });

  // Add product to list
  const handleAddProduct = () => {
    if (!newProduct.product_id || newProduct.qty < 1) return;

    const exists = selectedItems.find((i) => i.product_id === newProduct.product_id);

    if (exists) {
      onChange(
        selectedItems.map((i) =>
          i.product_id === newProduct.product_id ? { ...i, qty: i.qty + newProduct.qty } : i
        )
      );
    } else {
      onChange([...selectedItems, newProduct]);
    }

    setNewProduct({ product_id: "", qty: 1, notes: "", project_id: null });
  };

  // Update item at specific index
  const handleUpdateItem = (index, updatedItem) => {
    onChange(
      selectedItems.map((item, i) => (i === index ? updatedItem : item))
    );
  };

  // Remove item at specific index
  const handleRemoveItem = (index) => {
    onChange(selectedItems.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">

      {/* FILTERS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

        {/* BRAND */}
        <div className="flex gap-1">
          <Popover open={brandOpen} onOpenChange={setBrandOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="flex-1 justify-between">
                {selectedBrand || "Select brand"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[250px] p-0">
              <Command>
                <CommandInput placeholder="Search brands..." />
                <CommandList>
                  <CommandEmpty>No brand found.</CommandEmpty>
                  <CommandGroup>
                    {brands.map((b) => (
                      <CommandItem
                        key={b}
                        onSelect={() => {
                          setSelectedBrand(b);
                          setSelectedCategory("");
                          setSelectedSubcategory("");
                          setBrandOpen(false);
                        }}
                      >
                        {b}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            disabled={!selectedBrand}
            className="px-2"
            onClick={() => {
              setSelectedBrand("");
              setSelectedCategory("");
              setSelectedSubcategory("");
            }}
          >
            <X size={16} />
          </Button>
        </div>

        {/* CATEGORY */}
        <div className="flex gap-1">
          <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                disabled={!selectedBrand}
                className="flex-1 justify-between"
              >
                {selectedCategory || "Select category"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[250px] p-0">
              <Command>
                <CommandInput placeholder="Search categories..." />
                <CommandList>
                  <CommandEmpty>No category found.</CommandEmpty>
                  <CommandGroup>
                    {categories.map((c) => (
                      <CommandItem
                        key={c}
                        onSelect={() => {
                          setSelectedCategory(c);
                          setSelectedSubcategory("");
                          setCategoryOpen(false);
                        }}
                      >
                        {c}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            disabled={!selectedCategory}
            className="px-2"
            onClick={() => {
              setSelectedCategory("");
              setSelectedSubcategory("");
            }}
          >
            <X size={16} />
          </Button>
        </div>

        {/* SUBCATEGORY */}
        <div className="flex gap-1">
          <Popover open={subcategoryOpen} onOpenChange={setSubcategoryOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                disabled={!selectedCategory}
                className="flex-1 justify-between"
              >
                {selectedSubcategory || "Select subcategory"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[250px] p-0">
              <Command>
                <CommandInput placeholder="Search subcategories..." />
                <CommandList>
                  <CommandEmpty>No subcategory found.</CommandEmpty>
                  <CommandGroup>
                    {subcategories.map((s) => (
                      <CommandItem
                        key={s}
                        onSelect={() => {
                          setSelectedSubcategory(s);
                          setSubcategoryOpen(false);
                        }}
                      >
                        {s}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          <Button
            variant="ghost"
            disabled={!selectedSubcategory}
            className="px-2"
            onClick={() => setSelectedSubcategory("")}
          >
            <X size={16} />
          </Button>
        </div>

      </div>

      {/* Product Selection */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-7">
          <Label className="text-sm font-medium text-gray-700">Select Product</Label>

          <Popover open={productOpen} onOpenChange={setProductOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-between bg-white">
                {newProduct.product_id
                  ? products.find((p) => p.id.toString() === newProduct.product_id)?.name
                  : "Choose a product"}
              </Button>
            </PopoverTrigger>

            <PopoverContent className="w-[300px] p-0">
              <Command>
                <CommandInput
                  placeholder="Search products..."
                  onValueChange={setSearchTerm}
                />
                <CommandList>
                  <CommandEmpty>No products found.</CommandEmpty>
                  <CommandGroup>
                    {filteredProducts.map((p) => (
                      <CommandItem
                        key={p.id}
                        onSelect={() => {
                          setNewProduct((prev) => ({
                            ...prev,
                            product_id: p.id.toString(),
                          }));
                          setProductOpen(false);
                        }}
                        className="px-4 py-3 rounded-md my-1 cursor-pointer 
                                  hover:bg-gray-100 transition-all flex flex-col items-start"
                      >
                        <span className="font-medium text-gray-900">{p.name}</span>
                        <span className="text-xs text-gray-500">Stock: {p.quantity}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        <div className="md:col-span-3">
          <Label className="text-sm font-medium text-gray-700">Quantity</Label>
          <Input
            type="number"
            min="1"
            value={newProduct.qty}
            onChange={(e) =>
              setNewProduct((prev) => ({
                ...prev,
                qty: parseInt(e.target.value) || 1,
              }))
            }
          />
        </div>

        <div className="md:col-span-2">
          <Button className="w-full bg-gray-700 hover:bg-gray-800 text-white" onClick={handleAddProduct}>
            <Plus size={16} className="mr-1" /> Add
          </Button>
        </div>
      </div>

      {/* Selected Products */}
      {selectedItems.length > 0 ? (
        <div className="space-y-2">
          {selectedItems.map((item, idx) => (
            <ProductItem
              key={idx}
              item={item}
              index={idx}
              products={products}
              projects={projects}
              onChange={handleUpdateItem}
              onRemove={handleRemoveItem}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-8 bg-gray-50 border rounded-md border-dashed text-gray-500">
          No products added yet.
        </div>
      )}
    </div>
  );
}