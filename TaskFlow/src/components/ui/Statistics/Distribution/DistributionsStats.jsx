// DistributionsStats.jsx (TEST / MOCK PAGE)
import PageHero from "@/components/ui/Home/PageHero";
import { Button } from "@/components/ui/shadcn_components/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/shadcn_components/card";
import { Skeleton } from "@/components/ui/shadcn_components/skeleton";

export default function DistributionsStats() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        
        <PageHero
          title="Distributions Statistics"
          description="Operational, customer, and product analytics for distributions."
        />

        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* ===============================
           1. Operational Health (TOP)
           =============================== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Distribution Status Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Distribution Status Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>

          {/* Accounting Status Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle>Accounting Status Breakdown</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-48 w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </CardContent>
          </Card>
        </div>

        {/* ===============================
           2. Top Customers
           =============================== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Customers by # of Distributions */}
          <Card>
            <CardHeader>
              <CardTitle>Top Customers by # of Distributions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </CardContent>
          </Card>

          {/* Top Customers by Total Quantity */}
          <Card>
            <CardHeader>
              <CardTitle>Top Customers by Total Quantity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>

        {/* ===============================
           3. Top Products
           =============================== */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Top Products by Total Quantity */}
          <Card>
            <CardHeader>
              <CardTitle>Top Products by Total Quantity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </CardContent>
          </Card>

          {/* Top Products by # of Distributions */}
          <Card>
            <CardHeader>
              <CardTitle>Top Products by # of Distributions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-4 w-full" />
              ))}
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
