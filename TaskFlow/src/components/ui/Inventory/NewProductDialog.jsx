import { useState, useEffect } from "react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../shadcn_components/dialog";
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "../shadcn_components/tabs";

import { Button } from "../shadcn_components/button";
import { Input } from "../shadcn_components/input";
import SupplierSelect from "./SupplierSelect";
import { useSuppliers } from "./useSuppliers";
import { Plus, AlertTriangle } from "lucide-react";

import BrandSelect from "./BrandSelect";
import CategorySelect from "./CategorySelect";
import SubcategorySelect from "./SubcategorySelect";

const BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "";

export default function NewProductDialog() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("product");

  const { suppliers } = useSuppliers();

  // PRODUCT FORM
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [subcategory, setSubcategory] = useState("");
  const [supplier, setSupplier] = useState("");

  // All products for metadata
  const [allProducts, setAllProducts] = useState([]);

  useEffect(() => {
    if (!open) return;

    fetch(`${BASE_URL}/get_products.php`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setAllProducts(data);
      })
      .catch(() => console.error("Failed to fetch product metadata"));
  }, [open]);

  // DUPLICATE CHECK
  const [duplicateMatch, setDuplicateMatch] = useState(null);

  useEffect(() => {
    if (!productName.trim()) {
      setDuplicateMatch(null);
      return;
    }

    const controller = new AbortController();

    fetch(
      `${BASE_URL}/check_product_exists.php?name=${encodeURIComponent(
        productName
      )}`,
      { signal: controller.signal }
    )
      .then((res) => res.json())
      .then((data) => setDuplicateMatch(data.exists ? data.match : null))
      .catch(() => {});

    return () => controller.abort();
  }, [productName]);

  // FEEDBACK STATES
  const [productLoading, setProductLoading] = useState(false);
  const [productError, setProductError] = useState("");
  const [productSuccess, setProductSuccess] = useState("");

  // SUPPLIER FORM
  const [supName, setSupName] = useState("");
  const [supEmail, setSupEmail] = useState("");
  const [supPhone, setSupPhone] = useState("");
  const [supAddress, setSupAddress] = useState("");

  const [supplierLoading, setSupplierLoading] = useState(false);
  const [supplierError, setSupplierError] = useState("");
  const [supplierSuccess, setSupplierSuccess] = useState("");

  // Reset messages when switching tabs
  const handleTabChange = (value) => {
    setTab(value);
    setProductError("");
    setProductSuccess("");
    setSupplierError("");
    setSupplierSuccess("");
  };

  // CREATE PRODUCT
  async function createProduct() {
    setProductError("");
    setProductSuccess("");

    if (!productName.trim()) {
      setProductError("Product name is required.");
      return;
    }

    if (
      duplicateMatch &&
      duplicateMatch.toLowerCase().trim() === productName.toLowerCase().trim()
    ) {
      setProductError(`A product with this exact name exists: "${duplicateMatch}"`);
      return;
    }

    setProductLoading(true);

    try {
      const fd = new FormData();
      fd.append("name", productName);
      fd.append("brand", brand);
      fd.append("category", category);
      fd.append("subcategory", subcategory);

      const resp = await fetch(`${BASE_URL}/add_product.php`, {
        method: "POST",
        body: fd,
      }).then((r) => r.json());

      if (!resp?.success) {
        setProductError(resp?.message || "Failed to create product.");
        setProductLoading(false);
        return;
      }

      // Link supplier if selected
      if (supplier) {
        const fdLink = new FormData();
        fdLink.append("product_id", resp.product_id);
        fdLink.append("supplier_id", supplier);

        await fetch(`${BASE_URL}/assign_supplier_to_product.php`, {
          method: "POST",
          body: fdLink,
        });
      }

      setProductSuccess("Product created successfully!");
      setProductName("");
      setBrand("");
      setCategory("");
      setSubcategory("");
      setSupplier("");

      setTimeout(() => {
        setOpen(false);
        window.location.reload();
      }, 800);
    } catch (err) {
      setProductError("Something went wrong.");
    } finally {
      setProductLoading(false);
    }
  }

  // CREATE SUPPLIER
  async function createSupplier() {
    setSupplierError("");
    setSupplierSuccess("");

    if (!supName.trim()) {
      setSupplierError("Supplier name is required.");
      return;
    }

    setSupplierLoading(true);

    const fd = new FormData();
    fd.append("name", supName);
    fd.append("email", supEmail);
    fd.append("phone", supPhone);
    fd.append("address", supAddress);

    try {
      const resp = await fetch(`${BASE_URL}/add_supplier.php`, {
        method: "POST",
        body: fd,
      }).then((r) => r.json());

      if (!resp?.success) {
        setSupplierError(resp?.message || "Failed to create supplier.");
        setSupplierLoading(false);
        return;
      }

      setSupplierSuccess("Supplier created successfully!");

      setSupName("");
      setSupEmail("");
      setSupPhone("");
      setSupAddress("");

      setTimeout(() => {
        setSupplierSuccess("");
        setTab("product");
      }, 1000);
    } catch (err) {
      setSupplierError("Something went wrong.");
    } finally {
      setSupplierLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-gray-300 hover:bg-gray-200 text-gray-700 rounded-md px-4">
          <Plus size={16} /> New Product/Supplier
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader className="space-y-2 pb-4">
          <DialogTitle className="text-xl font-semibold">
            Add New Product or Supplier
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            And optionally link them together
          </p>
        </DialogHeader>

        <Tabs value={tab} onValueChange={handleTabChange} className="space-y-6">
          <TabsList className="grid grid-cols-2 w-full h-11">
            <TabsTrigger value="product" className="text-sm font-medium">
              Product
            </TabsTrigger>
            <TabsTrigger value="supplier" className="text-sm font-medium">
              Supplier
            </TabsTrigger>
          </TabsList>

          {/* ========== PRODUCT TAB ========== */}
          <TabsContent value="product" className="space-y-5 mt-0">
            <div className="space-y-4 border rounded-lg p-5 bg-slate-50/60">
              {/* PRODUCT NAME */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <Input 
                  value={productName} 
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Enter product name..."
                  className="h-10"
                />

                {duplicateMatch && (
                  <div className="flex items-start gap-2 text-sm text-yellow-700 bg-yellow-50 border border-yellow-200 px-3 py-2.5 rounded-md">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    <span>
                      A similar product exists: <strong>{duplicateMatch}</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* BRAND */}
              <BrandSelect
                products={allProducts}
                value={brand}
                onChange={(v) => {
                  setBrand(v);
                  setCategory("");
                  setSubcategory("");
                }}
              />

              {/* CATEGORY */}
              <CategorySelect
                products={allProducts}
                brand={brand}
                value={category}
                onChange={(v) => {
                  setCategory(v);
                  setSubcategory("");
                }}
              />

              {/* SUBCATEGORY */}
              <SubcategorySelect
                products={allProducts}
                brand={brand}
                category={category}
                value={subcategory}
                onChange={setSubcategory}
              />

              {/* SUPPLIER */}
              <div className="space-y-2 pt-2 border-t">
                <label className="text-sm font-medium text-gray-700">
                  Supplier <span className="text-gray-400">(optional)</span>
                </label>
                <SupplierSelect
                  suppliers={suppliers}
                  value={supplier}
                  onChange={setSupplier}
                  onAddSupplier={() => setTab("supplier")}
                />
              </div>
            </div>

            {/* FEEDBACK MESSAGES */}
            {productError && (
              <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-md">
                {productError}
              </div>
            )}

            {productSuccess && (
              <div className="text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-3 rounded-md">
                {productSuccess}
              </div>
            )}

            {/* CREATE BUTTON */}
            <Button 
              onClick={createProduct} 
              className="w-full h-11 text-base font-medium" 
              disabled={productLoading}
            >
              {productLoading ? "Creating..." : "Create Product"}
            </Button>
          </TabsContent>

          {/* ========== SUPPLIER TAB ========== */}
          <TabsContent value="supplier" className="space-y-5 mt-0">
            <div className="space-y-4 border rounded-lg p-5 bg-slate-50/60">
              {/* SUPPLIER NAME */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  Supplier Name <span className="text-red-500">*</span>
                </label>
                <Input 
                  value={supName} 
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="Enter supplier name..."
                  className="h-10"
                />
              </div>

              {/* EMAIL & PHONE */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Email</label>
                  <Input 
                    type="email"
                    value={supEmail} 
                    onChange={(e) => setSupEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="h-10"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-700">Phone</label>
                  <Input 
                    type="tel"
                    value={supPhone} 
                    onChange={(e) => setSupPhone(e.target.value)}
                    placeholder="+961 ..."
                    className="h-10"
                  />
                </div>
              </div>

              {/* ADDRESS */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">Address</label>
                <Input 
                  value={supAddress} 
                  onChange={(e) => setSupAddress(e.target.value)}
                  placeholder="Enter address..."
                  className="h-10"
                />
              </div>
            </div>

            {/* FEEDBACK MESSAGES */}
            {supplierError && (
              <div className="text-sm text-red-700 bg-red-50 border border-red-200 px-4 py-3 rounded-md">
                {supplierError}
              </div>
            )}

            {supplierSuccess && (
              <div className="text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-3 rounded-md">
                {supplierSuccess}
              </div>
            )}

            {/* CREATE BUTTON */}
            <Button 
              onClick={createSupplier} 
              className="w-full h-11 text-base font-medium" 
              disabled={supplierLoading}
            >
              {supplierLoading ? "Creating..." : "Create Supplier"}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}