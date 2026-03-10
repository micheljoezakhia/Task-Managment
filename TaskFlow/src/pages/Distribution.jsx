import { useState } from "react";
import PageHero from "@/components/ui/Home/PageHero";
import AddDistribution from "@/components/ui/Distributions/AddDistributions";
import DistributionsList from "@/components/ui/Distributions/DistributionsList";
import { Button } from "@/components/ui/shadcn_components/button";
import { Plus, X } from "lucide-react";

const Distributions = () => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleDistributionAdded = () => {
    setShowAddForm(false);
    setRefreshKey(prev => prev + 1); // trigger list refresh
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <div className="space-y-6 lg:space-y-8">
          {/* Page Hero */}
          <PageHero 
            title="Distributions" 
            description="Manage and track all distribution orders" 
          />

          {/* Add Distribution Section */}
          <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
            <div className="flex items-center gap-3 mb-6">
              <h2 className="text-xl font-semibold text-gray-900">Add Distribution</h2>
              <Button
                className="bg-stone-300 hover:bg-stone-400 transition-colors"
                variant="outline"
                size="sm"
                onClick={() => setShowAddForm(!showAddForm)}
                aria-label={showAddForm ? "Hide add distribution form" : "Show add distribution form"}
              >
                {showAddForm ? <X size={18} /> : <Plus size={18} />}
              </Button>
            </div>

            {showAddForm && (
              <AddDistribution onSuccess={handleDistributionAdded} />
            )}
          </div>

          {/* Distributions List */}
          <DistributionsList key={refreshKey} />
        </div>
      </div>
    </div>
  );
};

export default Distributions;