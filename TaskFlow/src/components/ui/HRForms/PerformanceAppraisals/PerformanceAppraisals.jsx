import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/shadcn_components/button";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import { Plus, Eye, ArrowLeft, TrendingUp, FileText } from "lucide-react";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;
const basePath = import.meta.env.MODE === "development" ? "" : "/TaskFlow";

export default function PerformanceAppraisals() {
  const [appraisals, setAppraisals] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchAppraisals();
  }, []);

  const fetchAppraisals = async () => {
    try {
      const res = await fetch(`${BASE_URL}/get_employee_appraisals.php`);
      const data = await res.json();

      if (data.success) {
        setAppraisals(data.data || []);
      }
    } catch (err) {
      console.error("Failed to load appraisals", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Back Button */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/hr-forms")}
          className="mb-4 sm:mb-6 hover:bg-gray-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to HR Forms
        </Button>

        {/* Header Section */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="rounded-lg bg-emerald-50 p-2 sm:p-3 flex-shrink-0">
                <TrendingUp className="h-6 w-6 sm:h-8 sm:w-8 text-emerald-600" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">
                  Performance Appraisals
                </h1>
                <p className="text-sm sm:text-base text-gray-600 mt-1">
                  View past employee appraisals or create a new one.
                </p>
              </div>
            </div>

            <Button
              onClick={() => navigate("new")}
              className="bg-emerald-600 hover:bg-emerald-700 w-full sm:w-auto shrink-0"
            >
              <Plus className="h-4 w-4 mr-2" />
              New Appraisal
            </Button>
          </div>
        </div>

        {/* Table Section */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-200">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900">
              All Appraisals
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Click on any row to view details
            </p>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-emerald-600 border-r-transparent mb-4"></div>
              <p className="text-sm sm:text-base text-gray-600">Loading appraisals...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead className="font-semibold text-xs sm:text-sm">Employee</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Supervisor</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Date</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Overall Rating</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Status</TableHead>
                    <TableHead className="text-right font-semibold text-xs sm:text-sm">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {appraisals.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="text-center py-12 text-gray-500"
                      >
                        <FileText className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 text-gray-400" />
                        <p className="text-sm sm:text-base font-medium">No appraisals found.</p>
                        <p className="text-xs sm:text-sm mt-1">
                          Create your first appraisal to get started.
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    appraisals.map((a) => (
                      <TableRow
                        key={a.id}
                        className="cursor-pointer hover:bg-gray-50 transition-colors"
                        onClick={() => navigate(`${a.id}`)}
                      >
                        <TableCell className="font-medium text-gray-900 text-xs sm:text-sm">
                          {a.employee_name}
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {a.supervisor_name}
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {a.appraisal_date}
                        </TableCell>
                        <TableCell>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 capitalize whitespace-nowrap">
                            {a.overall_rating.replace("_", " ")}
                          </span>
                        </TableCell>
                        <TableCell>
                          {a.locked ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 whitespace-nowrap">
                              Locked
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 whitespace-nowrap">
                              Draft
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`${a.id}`);
                            }}
                            className="hover:bg-gray-100 text-xs sm:text-sm"
                          >
                            <Eye className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                            <span className="hidden sm:inline">View</span>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}