import React, { useState } from "react";
import CustomersList from "@/components/ui/Customers/CustomersList";
import AddCustomer from "@/components/ui/Customers/AddCustomer";
import CustomerProjects from "@/components/ui/Customers/CustomerProjects";
import PageHero from "@/components/ui/Home/PageHero";
import { useTranslation } from "react-i18next";

export default function Customers() {
  const [refresh, setRefresh] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const { t } = useTranslation();

  const handleCustomerAdded = () => {
    setRefresh(!refresh); // trigger refresh in CustomersList
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="space-y-6 lg:space-y-8">
          {/* Page Hero */}
          <PageHero 
            title={t("customers_title")}
            description={t("customers_description")}
          />

          {/* Add Customer Form */}
          <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
            <AddCustomer onCustomerAdded={handleCustomerAdded} />
          </div>

          {/* Customer List */}
          <CustomersList
            refresh={refresh}
            onSelectCustomer={(customer) => setSelectedCustomer(customer)}
          />

          {/* Show projects for selected customer */}
          {selectedCustomer && (
            <div className="bg-white rounded-xl shadow-sm p-6">
              <CustomerProjects
                customerId={selectedCustomer.id}
                customerName={selectedCustomer.name}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}