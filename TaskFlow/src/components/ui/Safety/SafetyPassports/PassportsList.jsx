import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent } from "../../shadcn_components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../shadcn_components/table";
import { Button } from "../../shadcn_components/button";
import PageHero from "@/components/ui/Home/PageHero";
import { ArrowLeft, Search, Filter, Shield, FileText } from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const PassportsList = () => {
  const [passports, setPassports] = useState([]);
  const [filteredPassports, setFilteredPassports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const navigate = useNavigate();

  useEffect(() => {
    fetch(`${BASE_URL}/get_passports.php`)
      .then((res) => res.json())
      .then((data) => {
        console.log("Passports data:", data);
        if (data.success) {
          setPassports(data.passports);
          setFilteredPassports(data.passports);
        } else {
          console.error("Failed to fetch passports:", data.message);
        }
      })
      .catch((err) => console.error("Error fetching passports:", err))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    let filtered = [...passports];

    if (searchTerm) {
      filtered = filtered.filter((p) =>
        p.username.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (typeFilter !== "all") {
      filtered = filtered.filter((p) => p.passport_type === typeFilter);
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((p) => {
        const expired = isExpired(p.expiry_date);
        return statusFilter === "expired" ? expired : !expired;
      });
    }

    setFilteredPassports(filtered);
  }, [searchTerm, typeFilter, statusFilter, passports]);

  const renderCheck = (value) => (value === "1" || value === 1 ? "✅" : "❌");

  const isExpired = (expiryDate) => {
    const today = new Date();
    const expiry = new Date(expiryDate);
    return expiry < today;
  };

  const uniqueTypes = [...new Set(passports.map((p) => p.passport_type))];

  const handleClearFilters = () => {
    setSearchTerm("");
    setTypeFilter("all");
    setStatusFilter("all");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Back Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => window.history.back()}
          className="mb-4 sm:mb-6 hover:bg-gray-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Safety Dashboard
        </Button>

        {/* Header Section */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 mb-6">
          <div className="flex items-start gap-3 sm:gap-4">
            <div className="rounded-lg bg-blue-50 p-2 sm:p-3 flex-shrink-0">
              <Shield className="h-6 w-6 sm:h-8 sm:w-8 text-blue-600" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">
                Safety Passports
              </h1>
              <p className="text-sm sm:text-base text-gray-600 mt-1">
                Manage and review employee safety certifications
              </p>
            </div>
          </div>
        </div>

        {/* Filters Section */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 mb-6">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="w-5 h-5 text-gray-600" />
            <h3 className="text-base font-semibold text-gray-900">Search & Filters</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Search User
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by username..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Passport Type
              </label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">All Types</option>
                {uniqueTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div className="flex items-end">
              <Button
                onClick={handleClearFilters}
                variant="outline"
                className="w-full border-gray-300 hover:bg-gray-50 font-medium"
              >
                Clear Filters
              </Button>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200 mt-4">
            <p className="text-sm text-gray-600">
              Showing <span className="font-semibold text-gray-900">{filteredPassports.length}</span> of {passports.length} passports
            </p>
          </div>
        </div>

        {/* Table Section */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-200">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900">
              All Passports
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Employee safety certifications
            </p>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent mb-4"></div>
              <p className="text-sm sm:text-base text-gray-600">Loading passports...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead className="font-semibold text-xs sm:text-sm">
                      User
                    </TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">
                      Type
                    </TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">
                      Expiry Date
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {filteredPassports.length > 0 ? (
                    filteredPassports.map((p) => (
                      <TableRow
                        key={p.id}
                        className="cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => navigate(`/safety/passport/${p.user_id}`)}
                      >
                        <TableCell className="font-medium text-gray-900 text-xs sm:text-sm">
                          {p.username}
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {p.passport_type}
                        </TableCell>
                        <TableCell className="text-xs sm:text-sm">
                          <span
                            className={`inline-flex items-center ${
                              isExpired(p.expiry_date)
                                ? "text-red-600 font-medium"
                                : "text-gray-700"
                            }`}
                          >
                            {p.expiry_date}
                            {isExpired(p.expiry_date) && (
                              <span className="ml-2 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-medium">
                                Expired
                              </span>
                            )}
                          </span>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell
                        colSpan={3}
                        className="text-center py-12 text-gray-500"
                      >
                        <FileText className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 text-gray-400" />
                        <p className="text-sm sm:text-base font-medium">No passports found.</p>
                        <p className="text-xs sm:text-sm mt-1">
                          Safety passport records will appear here.
                        </p>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PassportsList;