import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Star, Eye, ArrowLeft, FileText } from "lucide-react";

import { Button } from "@/components/ui/shadcn_components/button";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui/shadcn_components/table";
import { useAuth } from "@/hooks/useAuth";
import SurveyPreview from "./SurveyPreview";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function CustomerSurveyAdmin() {
  const auth = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showPreview, setShowPreview] = useState(false);

  /* ----------------------------------------------------
     Load surveys
  ---------------------------------------------------- */
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(
          `${BASE_URL}/CustomerSurvey/surveys_admin_list.php`,
          {
            headers: {
              "X-User-Id": auth.userId,
            },
          }
        );
        const data = await res.json();
        if (data.success) {
          setRows(data.rows);
        }
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [auth.userId]);

  // Full-page preview view
  if (showPreview) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowPreview(false)}
            className="mb-4 sm:mb-6 hover:bg-gray-100"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Survey List
          </Button>

          <SurveyPreview 
            customerName="Preview Customer"
            previewMode={true}
          />
        </div>
      </div>
    );
  }

  // Main survey list view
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
          Back to HR Forms
        </Button>

        {/* Header Section */}
        <div className="bg-white rounded-lg border border-gray-200 p-4 sm:p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="rounded-lg bg-emerald-50 p-2 sm:p-3 flex-shrink-0">
                <Star className="h-6 w-6 sm:h-8 sm:w-8 text-emerald-600" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-xl sm:text-2xl font-semibold text-gray-900">
                  Customer Satisfaction Surveys
                </h1>
                <p className="text-sm sm:text-base text-gray-600 mt-1">
                  Review submitted customer feedback and satisfaction ratings.
                </p>
              </div>
            </div>

            <Button
              onClick={() => setShowPreview(true)}
              variant="outline"
              className="w-full sm:w-auto shrink-0"
            >
              <Eye className="h-4 w-4 mr-2" />
              Preview Survey
            </Button>
          </div>
        </div>

        {/* Info Card */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3 flex-1">
              <Star className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm text-blue-900">
                  <span className="font-medium">Want to send a survey?</span> Go to the Customers page and click the star icon on any customer card to send them a satisfaction survey via email or WhatsApp.
                </p>
              </div>
            </div>
            <Button
              onClick={() => navigate('/customers')}
              variant="default"
              size="sm"
              className="shrink-0 bg-blue-600 hover:bg-blue-700 text-white whitespace-nowrap"
            >
              Go to Customers
            </Button>
          </div>
        </div>

        {/* Table Section */}
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-gray-200">
            <h2 className="text-base sm:text-lg font-semibold text-gray-900">
              All Surveys
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">
              Customer feedback submissions
            </p>
          </div>

          {loading ? (
            <div className="p-12 text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-emerald-600 border-r-transparent mb-4"></div>
              <p className="text-sm sm:text-base text-gray-600">Loading surveys...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-gray-50">
                    <TableHead className="font-semibold text-xs sm:text-sm">Customer</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Date</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Avg Rating</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Time</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Quality</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Service</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Cleanliness</TableHead>
                    <TableHead className="font-semibold text-xs sm:text-sm">Feedback</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={8}
                        className="text-center py-12 text-gray-500"
                      >
                        <FileText className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 text-gray-400" />
                        <p className="text-sm sm:text-base font-medium">No surveys found.</p>
                        <p className="text-xs sm:text-sm mt-1">
                          Customer survey submissions will appear here.
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    rows.map((row) => (
                      <TableRow
                        key={row.survey_id}
                        className="hover:bg-gray-50 transition-colors"
                      >
                        <TableCell className="font-medium text-gray-900 text-xs sm:text-sm">
                          {row.customer_name}
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {new Date(row.completed_at).toLocaleDateString('en-US', { 
                            year: 'numeric', 
                            month: 'short', 
                            day: 'numeric' 
                          })}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Star className="h-3 w-3 sm:h-4 sm:w-4 text-yellow-500 fill-yellow-500" />
                            <span className="font-semibold text-xs sm:text-sm">{row.avg_rating}</span>
                            <span className="text-xs text-gray-500">/ 5</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {row.time_rating} / 5
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {row.quality_rating} / 5
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {row.niceness_rating} / 5
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm">
                          {row.cleanliness_rating} / 5
                        </TableCell>
                        <TableCell className="text-gray-700 text-xs sm:text-sm max-w-xs">
                          {row.notes ? (
                            <FeedbackCell notes={row.notes} />
                          ) : (
                            <span className="text-gray-400 italic">No feedback</span>
                          )}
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


function FeedbackCell({ notes }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const maxLength = 80; // Characters to show before truncating
  
  const shouldTruncate = notes.length > maxLength;
  const displayText = isExpanded || !shouldTruncate 
    ? notes 
    : notes.substring(0, maxLength) + '...';
  
  return (
    <div className="space-y-1">
      <p className="text-xs sm:text-sm text-gray-700 whitespace-pre-wrap">
        {displayText}
      </p>
      {shouldTruncate && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline focus:outline-none"
        >
          {isExpanded ? 'Show Less' : 'Read More'}
        </button>
      )}
    </div>
  );
}