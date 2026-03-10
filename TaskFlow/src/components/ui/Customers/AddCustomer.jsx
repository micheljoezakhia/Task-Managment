import React, { useState } from "react";
import { Button } from "../shadcn_components/button";
import { Card, CardContent } from "../shadcn_components/card";
import { Input } from "../shadcn_components/input";
import { Label } from "../shadcn_components/label";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { triggerNotificationRefresh } from "@/utils/notificationTrigger"; // 🆕 Import trigger

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AddCustomer({ onCustomerAdded }) {
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Customer name cannot be empty.");
      return;
    }

    const customerData = { name, email, phone, address };

    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/add_customer.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(customerData),
      });

      const result = await res.json();

      if (result.success) {
        toast.success("Customer added successfully!");

        // 🔔 Trigger immediate notification refresh
        triggerNotificationRefresh();

        // Reset form
        setName("");
        setEmail("");
        setPhone("");
        setAddress("");

        if (onCustomerAdded) onCustomerAdded();
        setShowForm(false);
      } else {
        toast.error("Error: " + (result.error || "Unknown error"));
      }
    } catch (err) {
      toast.error("Network error: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mb-8">
      {/* Header Section */}
      <div className="flex items-center gap-3 mb-6">
        <h2 className="text-xl font-semibold text-gray-900">Add New Customer</h2>
        <Button
          className="bg-stone-300 hover:bg-stone-400 transition-colors"
          variant="outline"
          size="sm"
          onClick={() => setShowForm(!showForm)}
          aria-label={showForm ? "Hide add customer form" : "Show add customer form"}
        >
          {showForm ? <X size={18} /> : <Plus size={18} />}
        </Button>
      </div>

      {/* Form Section */}
      {showForm && (
        <Card className="shadow-sm border border-gray-200">
          <CardContent className="p-8">
            <form onSubmit={handleSubmit} className="space-y-8">
              {/* Customer Information Section */}
              <div className="space-y-6">
                <h3 className="text-lg font-medium text-gray-900 border-b border-gray-200 pb-2">
                  Customer Information
                </h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Customer Name */}
                  <div className="md:col-span-2">
                    <Label htmlFor="name" className="text-sm font-medium text-gray-700">
                      Customer Name *
                    </Label>
                    <Input
                      id="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter customer name"
                      required
                      className="mt-1.5"
                    />
                  </div>

                  {/* Email */}
                  <div>
                    <Label htmlFor="email" className="text-sm font-medium text-gray-700">
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter email address"
                      className="mt-1.5"
                    />
                  </div>

                  {/* Phone */}
                  <div>
                    <Label htmlFor="phone" className="text-sm font-medium text-gray-700">
                      Phone
                    </Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Enter phone number"
                      className="mt-1.5"
                    />
                  </div>

                  {/* Address */}
                  <div className="md:col-span-2">
                    <Label htmlFor="address" className="text-sm font-medium text-gray-700">
                      Address
                    </Label>
                    <Input
                      id="address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Enter customer address"
                      className="mt-1.5"
                    />
                  </div>
                </div>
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
                      Adding...
                    </span>
                  ) : (
                    "Create Customer"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}