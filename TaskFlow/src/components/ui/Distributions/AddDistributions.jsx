import React, { useState, useEffect, useMemo } from "react";
import { Input } from "../shadcn_components/input";
import { Button } from "../shadcn_components/button";
import { Card, CardContent } from "../shadcn_components/card";
import { Textarea } from "../shadcn_components/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "../shadcn_components/select";
import { Label } from "../shadcn_components/label";
import { User, Calendar, FileText, DollarSign, Package, Plus, Trash2, ChevronsUpDown } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList
} from "../shadcn_components/command";
import {
  Popover,
  PopoverTrigger,
  PopoverContent
} from "../shadcn_components/popover";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AddDistribution({ onSuccess }) {
  const { userId } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);

  const [selectedBrand, setSelectedBrand] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedSubcategory, setSelectedSubcategory] = useState("");

  // ✅ Add open state for each popover
  const [customerOpen, setCustomerOpen] = useState(false);
  const [brandOpen, setBrandOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [subcategoryOpen, setSubcategoryOpen] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const todayISO = () => new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    customer_id: "",
    description: "",
    order_date: todayISO(),
    status: "won", // ✅ Changed default from 'pending' to 'won'
    total_amount: 0,
    created_by_user_id: userId,
    products: [] // { product_id: string, quantity: number, notes: string }
  });

  const [newProduct, setNewProduct] = useState({
    product_id: "",
    quantity: 1
  });

  const [loading, setLoading] = useState(false);
  const [attachmentFile, setAttachmentFile] = useState(null);

  useEffect(() => {
    if (!userId) return;

    setForm((prev) => ({
      ...prev,
      created_by_user_id: userId,
      order_date: prev.order_date || todayISO(), // ✅ if empty, set today
    }));
  }, [userId]);

  useEffect(() => {
    fetch(`${BASE_URL}/get_customers.php`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setCustomers(data);
      })
      .catch(() => console.error("Failed to fetch customers"));
  }, []);

  useEffect(() => {
    fetch(`${BASE_URL}/get_products.php`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setProducts(data);
      })
      .catch(() => console.error("Failed to fetch products"));
  }, []);

  // Fast lookup: productId -> product object
  const productsById = useMemo(() => {
    const map = new Map();
    for (const p of products) map.set(p.id?.toString(), p);
    return map;
  }, [products]);

  const selectedProductObj = useMemo(() => {
    return newProduct.product_id ? productsById.get(newProduct.product_id) : null;
  }, [newProduct.product_id, productsById]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) =>
      (!selectedBrand || p.brand === selectedBrand) &&
      (!selectedCategory || p.category === selectedCategory) &&
      (!selectedSubcategory || p.subcategory === selectedSubcategory)
    );
  }, [products, selectedBrand, selectedCategory, selectedSubcategory]);

  const handleAddProduct = () => {
    const pid = newProduct.product_id;
    const qty = parseInt(newProduct.quantity, 10);

    if (!pid || !Number.isFinite(qty) || qty < 1) return;

    setForm(prev => {
      const existingIndex = prev.products.findIndex(x => x.product_id === pid);

      // ✅ Merge duplicates (best UX)
      if (existingIndex !== -1) {
        const next = [...prev.products];
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: (parseInt(next[existingIndex].quantity, 10) || 0) + qty,
        };
        return { ...prev, products: next };
      }

      return {
        ...prev,
        products: [
          ...prev.products,
          { product_id: pid, quantity: qty, notes: "" }
        ]
      };
    });

    setNewProduct({ product_id: "", quantity: 1 });
  };

  const handleRemoveProduct = (index) => {
    setForm(prev => ({
      ...prev,
      products: prev.products.filter((_, i) => i !== index)
    }));
  };

  const updateItemField = (index, field, value) => {
    setForm(prev => {
      const next = [...prev.products];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, products: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.customer_id || form.products.length === 0) {
      toast.error("Please select a customer and add at least one product.");
      return;
    }

    // Ensure created_by_user_id is always correct
    const payload = {
      ...form,
      created_by_user_id: userId,
      products: form.products.map(item => ({
        product_id: item.product_id,
        quantity: parseInt(item.quantity, 10) || 0,
        notes: item.notes || ""
      })),
    };

    setLoading(true);

    try {
      // 1) Create distribution (JSON)
      const res = await fetch(`${BASE_URL}/add_distribution.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!data.success) {
        toast.error(data.message || "Something went wrong.");
        return;
      }

      const distributionId = data.distribution_id;

      // 2) Upload attachment (multipart) - only if selected
      if (attachmentFile) {
        const fd = new FormData();
        fd.append("distribution_id", distributionId);
        fd.append("file", attachmentFile);

        const upRes = await fetch(`${BASE_URL}/upload_distribution_attachment.php`, {
          method: "POST",
          body: fd,
        });

        const upData = await upRes.json();
        if (!upData.success) {
          toast.error(upData.message || "Attachment upload failed.");
          return;
        }
      }

      toast.success("Distribution added successfully!");

      // Reset form (with 'won' as default)
      setForm({
        customer_id: "",
        description: "",
        order_date: todayISO(), // ✅ reset = today
        status: "won", // ✅ Keep 'won' as default on reset
        total_amount: 0,
        created_by_user_id: userId,
        products: [],
      });
      setAttachmentFile(null);

      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err.message || "Failed to add distribution");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="shadow-sm border border-gray-200">
      <CardContent className="p-8">
        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Order Information Section */}
          <div className="space-y-6">
            <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2 flex items-center gap-2">
              <FileText className="w-5 h-5 text-muted-foreground" />
              Order Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Customer */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <User className="w-4 h-4 text-gray-500" />
                  Customer
                </Label>
                <Popover open={customerOpen} onOpenChange={setCustomerOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" role="combobox" className="w-full justify-between mt-1.5">
                      {form.customer_id
                        ? customers.find(c => c.id.toString() === form.customer_id)?.name
                        : "Select customer"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput placeholder="Search customers..." />
                      <CommandList>
                        <CommandEmpty>No customer found.</CommandEmpty>
                        <CommandGroup>
                          {customers.map(c => (
                            <CommandItem
                              key={c.id}
                              onSelect={() => {
                                setForm(prev => ({ ...prev, customer_id: c.id.toString() }));
                                setCustomerOpen(false);
                              }}
                            >
                              {c.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>

              {/* Order Date */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-500" />
                  Order Date
                </Label>
                <Input
                  type="date"
                  value={form.order_date}
                  onChange={(e) => setForm((prev) => ({ ...prev, order_date: e.target.value }))}
                  className="mt-1.5"
                />
              </div>

              {/* Status */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(val) => setForm((prev) => ({ ...prev, status: val }))}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="won">Won</SelectItem>
                    <SelectItem value="delivered">Delivered</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Total Amount */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-gray-500" />
                  Total Amount
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.total_amount === 0 ? "" : form.total_amount}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      total_amount: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="mt-1.5"
                  placeholder="0.00"
                />
              </div>

              {/* Description */}
              <div className="md:col-span-2 space-y-2">
                <Label className="text-sm font-medium text-gray-700">Description</Label>
                <Textarea
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Add any additional notes or instructions..."
                  className="mt-1.5 min-h-[100px] resize-none"
                />
              </div>

              {/* Attachment */}
              <div className="md:col-span-2 space-y-2">
                <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-gray-500" />
                  Attachment (optional)
                </Label>
                <Input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  onChange={(e) => setAttachmentFile(e.target.files?.[0] || null)}
                  className="mt-1.5"
                />
                {attachmentFile ? (
                  <p className="text-xs text-gray-600">Selected: {attachmentFile.name}</p>
                ) : (
                  <p className="text-xs text-muted-foreground">Attach invoice / signed document (PDF/JPG/PNG)</p>
                )}
              </div>
            </div>
          </div>

          {/* Products Section */}
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-gray-200 pb-2">
              <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-muted-foreground" />
                Products
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedBrand("");
                  setSelectedCategory("");
                  setSelectedSubcategory("");
                  setNewProduct((prev) => ({ ...prev, product_id: "" }));
                }}
              >
                Clear Filters
              </Button>
            </div>

            {/* Filters */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Brand */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Brand</Label>
                <Popover open={brandOpen} onOpenChange={setBrandOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-between mt-1.5">
                      {selectedBrand || "Select brand"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput placeholder="Search brands..." />
                      <CommandList>
                        <CommandEmpty>No brand found.</CommandEmpty>
                        <CommandGroup>
                          {Array.from(new Set(products.map((p) => p.brand)))
                            .filter(Boolean)
                            .map((b) => (
                              <CommandItem
                                key={b}
                                onSelect={() => {
                                  setSelectedBrand(b);
                                  setSelectedCategory("");
                                  setSelectedSubcategory("");
                                  setNewProduct((prev) => ({ ...prev, product_id: "" }));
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
              </div>

              {/* Category */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Category</Label>
                <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-between mt-1.5">
                      {selectedCategory || "Select category"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput placeholder="Search categories..." />
                      <CommandList>
                        <CommandEmpty>No category found.</CommandEmpty>
                        <CommandGroup>
                          {selectedBrand &&
                            Array.from(
                              new Set(
                                products
                                  .filter((p) => p.brand === selectedBrand)
                                  .map((p) => p.category)
                              )
                            )
                              .filter(Boolean)
                              .map((c) => (
                                <CommandItem
                                  key={c}
                                  onSelect={() => {
                                    setSelectedCategory(c);
                                    setSelectedSubcategory("");
                                    setNewProduct((prev) => ({ ...prev, product_id: "" }));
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
              </div>

              {/* Subcategory */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Subcategory</Label>
                <Popover open={subcategoryOpen} onOpenChange={setSubcategoryOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-between mt-1.5">
                      {selectedSubcategory || "Select subcategory"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[300px] p-0">
                    <Command>
                      <CommandInput placeholder="Search subcategories..." />
                      <CommandList>
                        <CommandEmpty>No subcategory found.</CommandEmpty>
                        <CommandGroup>
                          {selectedBrand &&
                            selectedCategory &&
                            Array.from(
                              new Set(
                                products
                                  .filter(
                                    (p) =>
                                      p.brand === selectedBrand &&
                                      p.category === selectedCategory
                                  )
                                  .map((p) => p.subcategory)
                              )
                            )
                              .filter(Boolean)
                              .map((s) => (
                                <CommandItem
                                  key={s}
                                  onSelect={() => {
                                    setSelectedSubcategory(s);
                                    setNewProduct((prev) => ({ ...prev, product_id: "" }));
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
              </div>
            </div>

            {/* Add Product Form */}
            <div className="bg-muted rounded-lg p-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Product Picker */}
                <div className="sm:col-span-7 space-y-2 min-w-0">
                  <Label className="text-sm font-medium">Select Product</Label>
                  <Popover open={productOpen} onOpenChange={setProductOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="outline" role="combobox" className="w-full justify-between bg-background min-w-0">
                        <span className="truncate">
                          {newProduct.product_id
                            ? productsById.get(newProduct.product_id)?.name
                            : "Choose a product"}
                        </span>
                        <ChevronsUpDown className="w-4 h-4 shrink-0 ml-2 text-muted-foreground" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[360px] p-0">
                      <Command>
                        <CommandInput placeholder="Search products..." />
                        <CommandList>
                          <CommandEmpty>No product found.</CommandEmpty>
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
                              >
                                <div className="flex w-full items-center justify-between gap-3 min-w-0">
                                  <span className="truncate">{p.name}</span>
                                  <span className="text-xs text-muted-foreground whitespace-nowrap shrink-0">
                                    In Stock: {p.quantity}
                                  </span>
                                </div>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>

                  {/* ✅ Show available stock under picker */}
                  {selectedProductObj ? (
                    <div className="text-xs text-muted-foreground">
                      Available in stock: <span className="font-medium">{selectedProductObj.quantity}</span>
                    </div>
                  ) : null}
                </div>

                {/* Quantity */}
                <div className="sm:col-span-3 space-y-2">
                  <Label className="text-sm font-medium">Quantity</Label>
                  <Input
                    type="number"
                    min="1"
                    step="1"
                    value={newProduct.quantity}
                    onChange={(e) =>
                      setNewProduct((prev) => ({
                        ...prev,
                        quantity: e.target.value,
                      }))
                    }
                    placeholder="1"
                  />
                </div>

                {/* Add Button */}
                <div className="sm:col-span-2 flex items-end">
                  <Button
                    type="button"
                    onClick={handleAddProduct}
                    className="w-full gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    Add
                  </Button>
                </div>
              </div>
            </div>

            {/* Products List */}
            {form.products.length > 0 ? (
              <div className="space-y-2">
                <div className="text-sm font-medium text-gray-700">
                  Added Products ({form.products.length})
                </div>

                <div className="space-y-3">
                  {form.products.map((item, index) => {
                    const prod = productsById.get(item.product_id);
                    const productName = prod?.name || "Unknown";
                    const availableQty = prod?.quantity ?? "—";

                    return (
                      <div
                        key={`${item.product_id}-${index}`}
                        className="border rounded-lg p-4 hover:shadow-sm transition-shadow space-y-3"
                      >
                        {/* Header row: name + delete button */}
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 bg-muted rounded-lg shrink-0">
                              <Package className="w-4 h-4 text-muted-foreground" />
                            </div>

                            <div className="min-w-0">
                              <p className="font-medium text-gray-900 truncate">{productName}</p>
                              <p className="text-xs text-muted-foreground">
                                In Stock: <span className="font-medium">{availableQty}</span>
                              </p>
                            </div>
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => handleRemoveProduct(index)}
                            className="text-destructive hover:text-destructive shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>

                        {/* Quantity + Notes */}
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                          <div className="sm:col-span-3 space-y-2">
                            <Label className="text-sm font-medium">Quantity</Label>
                            <Input
                              type="number"
                              min="1"
                              step="1"
                              value={item.quantity}
                              onChange={(e) =>
                                updateItemField(index, "quantity", e.target.value)
                              }
                            />
                          </div>

                          <div className="sm:col-span-9 space-y-2">
                            <Label className="text-sm font-medium">Item Notes</Label>
                            <Textarea
                              value={item.notes || ""}
                              onChange={(e) =>
                                updateItemField(index, "notes", e.target.value)
                              }
                              placeholder="Optional notes for this product (saved with the inventory order item)..."
                              className="min-h-[70px] resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 bg-muted rounded-lg border-2 border-dashed">
                <Package className="w-12 h-12 text-muted-foreground mx-auto mb-2" />
                <p className="text-muted-foreground text-sm">No products added yet</p>
                <p className="text-muted-foreground text-xs mt-1">
                  Add products using the form above
                </p>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pt-6 border-t border-gray-200">
            <Button
              type="submit"
              disabled={loading}
              className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  Processing...
                </span>
              ) : (
                "Create Distribution"
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}