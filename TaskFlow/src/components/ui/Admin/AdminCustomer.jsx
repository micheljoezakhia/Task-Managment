import React, { useState } from "react";
import AdminCustomersList from "./AdminCustomerList";
import { Input } from "../shadcn_components/input";
import { Search } from "lucide-react";
import PageHero from "../Home/PageHero";

export default function AdminCustomers() {
  const [search, setSearch] = useState("");
  const [refresh, setRefresh] = useState(false);

  return (
    <div className="space-y-6 p-6">
      {/* HEADER */}
      <PageHero
        title="Customer Management"
        description="Manage and monitor your customer base"
      />

      {/* SEARCH */}
      <div className="border rounded-lg p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* LIST */}
      <AdminCustomersList refresh={refresh} search={search} />
    </div>
  );
}