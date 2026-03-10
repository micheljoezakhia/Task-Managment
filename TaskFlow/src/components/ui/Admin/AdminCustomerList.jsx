import React, { useEffect, useState } from "react";
import AdminCustomerCard from "./AdminCustomerCard";
import { RefreshCcw, Users } from "lucide-react";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AdminCustomersList({ refresh, search = "" }) {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchCustomers = () => {
    setLoading(true);
    fetch(`${BASE_URL}/get_customers.php`)
      .then((res) => res.json())
      .then((data) => {
        setCustomers(data || []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching customers:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchCustomers();
  }, [refresh]);

const handleEdit = async (customer, updatedData) => {
  const formData = new FormData();
  formData.append("action", "update");
  formData.append("id", customer.id);
  formData.append("name", updatedData.name);
  formData.append("email", updatedData.email);
  formData.append("phone", updatedData.phone);
  formData.append("address", updatedData.address);

  try {
    const res = await fetch(`${BASE_URL}/admin_customers.php`, {
      method: "POST",
      body: formData,
    });

    const result = await res.json();

    if (!result.success) {
      toast.error(result.message || "Failed to update customer");
      return;
    }

    fetchCustomers();

  } catch (err) {
    toast.error("Network error while updating customer");
  }
};

const handleDelete = async (customerId) => {
  const formData = new FormData();
  formData.append("action", "delete");
  formData.append("id", customerId);

  try {
    const res = await fetch(`${BASE_URL}/admin_customers.php`, {
      method: "POST",
      body: formData,
    });

    const result = await res.json();

    if (!result.success) {
      toast.error(result.message || "Failed to delete customer");
      return;
    }

    setCustomers((prev) =>
      prev.filter((c) => c.id !== customerId)
    );

  } catch (err) {
    toast.error("Network error while deleting customer");
  }
};


  // Filter customers by search
  const filteredCustomers = customers.filter((c) => {
    if (!search) return true;
    const term = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      (c.email && c.email.toLowerCase().includes(term))
    );
  });

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <RefreshCcw className="w-8 h-8 text-muted-foreground animate-spin mb-3" />
        <span className="text-sm text-muted-foreground">Loading customers...</span>
      </div>
    );
  }

  if (customers.length === 0) {
    return (
      <div className="border rounded-lg p-12">
        <div className="flex flex-col items-center gap-3">
          <Users className="w-12 h-12 text-muted-foreground" />
          <div className="text-center">
            <p className="text-sm font-medium">No customers yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Add your first customer to get started
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (filteredCustomers.length === 0) {
    return (
      <div className="border rounded-lg p-12">
        <div className="flex flex-col items-center gap-3">
          <Users className="w-10 h-10 text-muted-foreground" />
          <div className="text-center">
            <p className="text-sm font-medium">No matches found</p>
            <p className="text-xs text-muted-foreground mt-1">
              Try adjusting your search
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {search && (
        <div className="text-sm text-muted-foreground">
          Showing {filteredCustomers.length} of {customers.length} customers
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.map((customer) => (
          <AdminCustomerCard
            key={customer.id}
            customer={customer}
            onEdit={handleEdit}
            onDelete={handleDelete}
          />
        ))}
      </div>
    </div>
  );
}