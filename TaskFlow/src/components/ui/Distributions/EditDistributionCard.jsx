import React, { useState, useEffect, useMemo } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { Input } from "@/components/ui/shadcn_components/input";
import { Label } from "../shadcn_components/label";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/shadcn_components/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/shadcn_components/command";
import { Package, Trash2, Plus, X } from "lucide-react";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

let PRODUCTS_CACHE = null;

export default function EditDistributionProducts({ dist, onClose, onUpdate }) {
  const [allProducts, setAllProducts] = useState([]);
  const [form, setForm] = useState({ products: [] });
  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedSubcategory, setSelectedSubcategory] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [newProduct, setNewProduct] = useState({ product_id: "", quantity: 1 });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    // Pre-fill form with existing products
    setForm({
      products: dist.products?.map(p => ({
        product_id: p.product_id.toString(),
        quantity: p.quantity
      })) || []
    });
  }, [dist]);

const fetchProducts = async () => {
  if (PRODUCTS_CACHE) {
    setAllProducts(PRODUCTS_CACHE);
    return;
  }

  try {
    const res = await fetch(`${BASE_URL}/get_products.php`);
    const data = await res.json();
    if (Array.isArray(data)) {
      PRODUCTS_CACHE = data;
      setAllProducts(data);
    }
  } catch (err) {
    console.error("Failed to fetch products", err);
  }
};


  const handleAddProduct = () => {
    if (!newProduct.product_id) return;
    setForm(prev => ({
      ...prev,
      products: [...prev.products, newProduct]
    }));
    setNewProduct({ product_id: "", quantity: 1 });
  };

  const handleRemoveProduct = (idx) => {
    setForm(prev => ({
      ...prev,
      products: prev.products.filter((_, i) => i !== idx)
    }));
  };

  const saveProducts = async () => {
    if (saving) return;


    setSaving(true);
    try {
      const res = await fetch(`${BASE_URL}/edit_distributions.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_products",
          id: dist.id,
          products: form.products.map(p => ({
            product_id: parseInt(p.product_id),
            quantity: p.quantity
          }))
        })
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Products updated!");
        onUpdate(form.products.map(p => ({
          product_id: p.product_id,
          product_name: allProducts.find(prod => prod.id.toString() === p.product_id)?.name || "Unknown",
          quantity: p.quantity
        })));
      } else {
        toast.error(data.message || "Failed to update products");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error updating products");
    }finally {
    setSaving(false);
    }
  };

const filteredProducts = useMemo(() => {
  return allProducts.filter(p =>
    (!selectedBrand || p.brand === selectedBrand) &&
    (!selectedCategory || p.category === selectedCategory) &&
    (!selectedSubcategory || p.subcategory === selectedSubcategory)
  );
}, [allProducts, selectedBrand, selectedCategory, selectedSubcategory]);


  return (
    <Card className="rounded-lg shadow-lg border border-gray-300 bg-white max-w-3xl mx-auto mt-4">
      <CardHeader className="flex justify-between items-center pb-3 border-b border-gray-200">
        <CardTitle>Edit Products for {dist.customer_name}</CardTitle>
        <Button variant="outline" size="sm" onClick={onClose}>
          <X className="w-4 h-4 mr-1" /> Close
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-between">{selectedBrand || "Select Brand"}</Button>
            </PopoverTrigger>
            <PopoverContent className="w-[300px] p-0">
              <Command>
                <CommandInput placeholder="Search brands..." onValueChange={setSearchTerm} />
                <CommandList>
                  <CommandEmpty>No brand found</CommandEmpty>
                  <CommandGroup>
                    {Array.from(new Set(allProducts.map(p => p.brand)))
                      .filter(b => b.toLowerCase().includes(searchTerm.toLowerCase()))
                      .map(b => (
                        <CommandItem key={b} onSelect={() => { setSelectedBrand(b); setSelectedCategory(""); setSelectedSubcategory(""); setNewProduct({ product_id: "", quantity: 1 }); }}>
                          {b}
                        </CommandItem>
                      ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-between">{selectedCategory || "Select Category"}</Button>
            </PopoverTrigger>
            <PopoverContent className="w-[300px] p-0">
              <Command>
                <CommandInput placeholder="Search categories..." onValueChange={setSearchTerm} />
                <CommandList>
                  <CommandEmpty>No category found</CommandEmpty>
                  <CommandGroup>
                    {selectedBrand && Array.from(new Set(allProducts.filter(p => p.brand === selectedBrand).map(p => p.category)))
                      .filter(c => c.toLowerCase().includes(searchTerm.toLowerCase()))
                      .map(c => (
                        <CommandItem key={c} onSelect={() => { setSelectedCategory(c); setSelectedSubcategory(""); setNewProduct({ product_id: "", quantity: 1 }); }}>
                          {c}
                        </CommandItem>
                      ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-between">{selectedSubcategory || "Select Subcategory"}</Button>
            </PopoverTrigger>
            <PopoverContent className="w-[300px] p-0">
              <Command>
                <CommandInput placeholder="Search subcategories..." onValueChange={setSearchTerm} />
                <CommandList>
                  <CommandEmpty>No subcategory found</CommandEmpty>
                  <CommandGroup>
                    {selectedBrand && selectedCategory &&
                      Array.from(new Set(allProducts.filter(p => p.brand === selectedBrand && p.category === selectedCategory).map(p => p.subcategory)))
                        .filter(s => s.toLowerCase().includes(searchTerm.toLowerCase()))
                        .map(s => (
                          <CommandItem key={s} onSelect={() => setSelectedSubcategory(s)}>
                            {s}
                          </CommandItem>
                        ))
                    }
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>

        {/* Add Product */}
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 space-y-2">
              <Label>Select Product</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between bg-white">
                    {newProduct.product_id ? allProducts.find(p => p.id.toString() === newProduct.product_id)?.name : "Choose a product"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[300px] p-0">
                  <Command>
                    <CommandInput placeholder="Search products..." onValueChange={setSearchTerm} />
                    <CommandList>
                      <CommandEmpty>No product found</CommandEmpty>
                      <CommandGroup>
                        {filteredProducts.map(p => (
                          <CommandItem key={p.id} onSelect={() => setNewProduct(prev => ({ ...prev, product_id: p.id.toString() }))}>
                            {p.name}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            <div className="md:col-span-3 space-y-2">
              <Label>Quantity</Label>
              <Input
                type="number"
                min="1"
                value={newProduct.quantity}
                onChange={e => setNewProduct(prev => ({ ...prev, quantity: parseInt(e.target.value) || 1 }))}
              />
            </div>

            <div className="md:col-span-2 flex items-end">
              <Button className="w-full bg-gray-700 text-white" onClick={handleAddProduct}>
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>
          </div>
        </div>

        {/* Products List */}
        {form.products.length > 0 ? (
          <div className="space-y-2">
            {form.products.map((p, idx) => {
              const productName = allProducts.find(prod => prod.id.toString() === p.product_id)?.name || "Unknown";
              return (
                <div key={idx} className="flex items-center justify-between p-4 bg-white border border-gray-200 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Package className="w-4 h-4 text-gray-700" />
                    <span className="text-sm font-medium">{productName}</span>
                    <span className="text-sm text-gray-600">Qty: {p.quantity}</span>
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => handleRemoveProduct(idx)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-gray-500 italic text-center">No products added yet</p>
        )}

        <div className="flex justify-end mt-4 gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            className="bg-black text-white"
            onClick={saveProducts}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Products"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
