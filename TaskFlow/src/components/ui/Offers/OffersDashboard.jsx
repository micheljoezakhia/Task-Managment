import React, { useEffect, useState } from "react";
import OffersList from "./OffersList";
import CustomerCombobox from "./CustomerCombobox";
import NewCustomerDialog from "./NewCustomerDialog";
import FileUpload from "./FileUpload";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/shadcn_components/input";
import { Button } from "@/components/ui/shadcn_components/button";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import { Textarea } from "@/components/ui/shadcn_components/textarea";
import { Label } from "@/components/ui/shadcn_components/label";
import { 
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/shadcn_components/select";
import { 
  Plus, 
  X, 
  FileText, 
  User, 
  DollarSign, 
  Tag
} from "lucide-react";
import PageHero from "../Home/PageHero";
import { toast } from "sonner";

export default function OffersDashboard({
  baseUrl,
  listEndpoint = "/get_leads.php",
  addEndpoint = "/add_leads.php",
  convertEndpoint = "/convert_to_project.php",
  customersEndpoint = "/get_customers.php",
  addCustomerEndpoint = "/add_customer.php",
}) {
  const [refreshKey, setRefreshKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const { userId } = useAuth();

  const [showForm, setShowForm] = useState(false);

  // form
  const [title, setTitle] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState(null);
  const [price, setPrice] = useState("");
  const [offerType, setOfferType] = useState("");

  // customers
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);

  // create-customer modal
  const [createOpen, setCreateOpen] = useState(false);

  // Fetch customers
  useEffect(() => {
    let alive = true;
    async function fetchCustomers() {
      try {
        setLoadingCustomers(true);
        const res = await fetch(`${baseUrl}${customersEndpoint}`);
        const json = await res.json();

        const raw = Array.isArray(json) ? json : (json?.customers || []);
        const normalized = raw
          .map((c) => {
            const id = c?.id ?? c?.customer_id;
            if (id == null) return null;
            const name =
              c?.name ??
              c?.customer_name ??
              c?.full_name ??
              c?.username ??
              `Customer #${id}`;
            return { id: String(id), name: String(name) };
          })
          .filter(Boolean);

        if (alive) setCustomers(normalized);
      } catch {
        if (alive) {
          setCustomers([]);
          toast.error("Failed to load customers");
        }
      } finally {
        if (alive) setLoadingCustomers(false);
      }
    }
    fetchCustomers();
    return () => { alive = false; };
  }, [baseUrl, customersEndpoint]);

  function handleCustomerCreated(newCust) {
    const normalized = { id: String(newCust.id), name: newCust.name || `Customer #${newCust.id}` };
    setCustomers((prev) => [normalized, ...prev]);
    setCustomerId(String(newCust.id));
  }

  function resetForm() {
    setTitle("");
    setCustomerId("");
    setNotes("");
    setFile(null);
    setPrice("");
    setOfferType("");
  }

  async function handleAdd(e) {
    e.preventDefault();
    if (saving) return;

    if (!title.trim()) {
      toast.error("Offer title is required");
      return;
    }

    if (!file) {
      toast.error("Attachment is required");
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("title", title.trim());
      if (customerId) fd.append("customer_id", customerId);
      if (notes) fd.append("notes", notes.trim());
      fd.append("file", file);
      if (userId) fd.append("created_by", userId);
      if (price !== "") fd.append("price", price);
      if (offerType) fd.append("offer_type", offerType);

      const res = await fetch(`${baseUrl}${addEndpoint}`, {
        method: "POST",
        body: fd,
      });

      const json = await res.json();

      if (json?.success) {
        toast.success("Offer added successfully");
        resetForm();
        setShowForm(false);
        setRefreshKey((k) => k + 1);
      } else {
        toast.error(json?.message || "Failed to add offer/lead.");
      }
    } catch {
      toast.error("Network error while adding offer/lead.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 lg:space-y-8">
      {/* HEADER */}
      <PageHero
        title="Offers / Leads"
        description="Create and track all offers and leads all in one place."
      />

      {/* ADD FORM SECTION */}
      <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-6">
          <h2 className="text-xl font-semibold text-gray-900">Add Offer / Lead</h2>
          <Button
            className="bg-stone-300 hover:bg-stone-400 transition-colors"
            variant="outline"
            size="sm"
            onClick={() => setShowForm(!showForm)}
            aria-label={showForm ? "Hide add offer form" : "Show add offer form"}
          >
            {showForm ? <X size={18} /> : <Plus size={18} />}
          </Button>
        </div>

        {showForm && (
          <Card className="shadow-sm border border-gray-200">
            <CardContent className="p-8">
              <form onSubmit={handleAdd} className="space-y-8">
                {/* Basic Information Section */}
                <div className="space-y-6">
                  <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                    Basic Information
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Title */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-gray-500" />
                        Offer/Lead Title *
                      </Label>
                      <Input
                        required
                        placeholder="Enter title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>

                    {/* Customer */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                        <User className="w-4 h-4 text-gray-500" />
                        Customer
                      </Label>
                      <div className="mt-1.5">
                        <CustomerCombobox
                          customers={customers}
                          value={customerId}
                          onChange={setCustomerId}
                          disabled={loadingCustomers}
                          placeholder={loadingCustomers ? "Loading customers…" : "Select Customer"}
                          onCreateRequest={() => setCreateOpen(true)}
                        />
                      </div>
                    </div>

                    {/* Notes */}
                    <div className="md:col-span-2 space-y-2">
                      <Label className="text-sm font-medium text-gray-700">Notes</Label>
                      <Textarea
                        rows={3}
                        placeholder="Add any additional notes or details..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        className="mt-1.5"
                      />
                    </div>

                    {/* File Upload */}
                    <div className="md:col-span-2 space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-gray-500" />
                        Attachment *
                      </Label>
                      <div className="mt-1.5">
                        <FileUpload
                          value={file}
                          onChange={setFile}
                          hint="PDF, images or office docs (max 25MB)"
                          accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv"
                          maxSizeMB={25}
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Offer Details Section */}
                <div className="space-y-6">
                  <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                    Offer Details
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Price */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-gray-500" />
                        Price
                      </Label>
                      <Input
                        inputMode="decimal"
                        placeholder="e.g. 12000.00"
                        value={price}
                        onChange={(e) => {
                          const v = e.target.value.replace(/[^\d.,]/g, "").replace(",", ".");
                          const cleaned = v.split(".").slice(0, 2).join(".");
                          setPrice(cleaned);
                        }}
                        className="mt-1.5"
                      />
                      <p className="text-xs text-muted-foreground">Use a dot for decimals</p>
                    </div>

                    {/* Type */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                        <Tag className="w-4 h-4 text-gray-500" />
                        Type
                      </Label>
                      <Select value={offerType} onValueChange={setOfferType}>
                        <SelectTrigger className="mt-1.5">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="OFFER">Offer</SelectItem>
                          <SelectItem value="TENDER">Tender</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Submit Button */}
                <div className="flex justify-end pt-6 border-t border-gray-200">
                  <Button
                    type="submit"
                    disabled={saving}
                    className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {saving ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Saving...
                      </span>
                    ) : (
                      "Save Offer/Lead"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      {/* OFFERS LIST */}
      <OffersList
        key={refreshKey}
        baseUrl={baseUrl}
        listEndpoint={listEndpoint}
        convertEndpoint={convertEndpoint}
        onConverted={() => setRefreshKey((k) => k + 1)}
        customers={customers}
        loadingCustomers={loadingCustomers}
      />

      {/* NEW CUSTOMER DIALOG */}
      <NewCustomerDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        baseUrl={baseUrl}
        endpoint={addCustomerEndpoint}
        onCreated={handleCustomerCreated}
      />
    </div>
  );
}