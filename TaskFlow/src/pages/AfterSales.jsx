import { useState } from "react";
import PageHero from "@/components/ui/Home/PageHero";
import AddAfterSales from "@/components/ui/After Sales/AddAfterSales";
import AfterSalesList from "@/components/ui/After Sales/AfterSalesList";
import { useTranslation } from "react-i18next";

const AfterSalesDashboard = () => {
  const { t } = useTranslation();
  const [refreshKey, setRefreshKey] = useState(0); // trigger list refresh

  const handleAfterSalesAdded = () => {
    // trigger AfterSalesList refresh by changing key
    setRefreshKey(prev => prev + 1);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="space-y-6 lg:space-y-8">
          {/* Page Hero */}
          <PageHero 
            title={t("after_sales_title")} 
            description={t("after_sales_description")} 
          />

          {/* Add After Sales Form */}
          <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
            <AddAfterSales onSuccess={handleAfterSalesAdded} />
          </div>

          {/* After Sales List */}
          <AfterSalesList key={refreshKey} />
        </div>
      </div>
    </div>
  );
};

export default AfterSalesDashboard;