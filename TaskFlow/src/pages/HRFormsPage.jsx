import React from "react";
import { FileText, TrendingUp, X, Clock, Star } from "lucide-react";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import { useNavigate } from "react-router-dom";
import PageHero from "@/components/ui/Home/PageHero";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth"; // Added this

export default function HRPage() {
  const navigate = useNavigate();
  const { userId, isAdmin } = useAuth(); // Get the current user ID
  const [showOrgChart, setShowOrgChart] = React.useState(false);

const allowedUserIds = [41, 38, 112, 115, 117];
const canSeeAttendance = isAdmin || allowedUserIds.includes(Number(userId));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Page Header */}
        <div className="mb-8">
          <PageHero
            title="Human Resources"
            description="Manage employee records, performance evaluations, and HR processes."
          />
        </div>

        {/* Organization Chart Button */}
        <Card
          onClick={() => setShowOrgChart(true)}
          className="cursor-pointer hover:shadow-lg hover:border-gray-300 transition-all duration-200 border border-gray-200 mb-6"
        >
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-emerald-50 p-3">
                <FileText className="h-6 w-6 text-emerald-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-1">Organization Chart</h3>
                <p className="text-sm text-gray-500 leading-relaxed">
                  View the full company organizational structure.
                </p>
              </div>
            </div>
            <div className="mt-4 pt-4 border-t border-gray-100">
              <span className="text-xs font-medium text-emerald-600 uppercase tracking-wide">
                View Organization Chart →
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Forms Section */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">HR Forms & Documents</h2>
          </div>

          {/* Forms Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Performance Appraisal Card */}
            <Card
              onClick={() => navigate("/hr-forms/performance-appraisal")}
              className="cursor-pointer hover:shadow-lg hover:border-gray-300 transition-all duration-200 border border-gray-200"
            >
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="rounded-lg bg-emerald-50 p-3">
                    <TrendingUp className="h-6 w-6 text-emerald-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">Performance Appraisal</h3>
                    <p className="text-sm text-gray-500 leading-relaxed">
                      Employee performance evaluation forms and history.
                    </p>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <span className="text-xs font-medium text-emerald-600 uppercase tracking-wide">
                    View All Records →
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Customer Satisfaction Surveys */}
            <Card
              onClick={() => navigate("/hr-forms/customer-surveys")}
              className="cursor-pointer hover:shadow-lg hover:border-gray-300 transition-all duration-200 border border-gray-200"
            >
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="rounded-lg bg-yellow-50 p-3">
                    <Star className="h-6 w-6 text-yellow-600" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 mb-1">Customer Satisfaction Surveys</h3>
                    <p className="text-sm text-gray-500 leading-relaxed">
                      View customer feedback, ratings, and satisfaction trends.
                    </p>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <span className="text-xs font-medium text-yellow-600 uppercase tracking-wide">
                    View Survey Results →
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Attendance & Time Tracking - ONLY VISIBLE TO ALLOWED IDS */}
            {canSeeAttendance && (
              <Card
                onClick={() => navigate("/hr-forms/attendance")}
                className="cursor-pointer hover:shadow-lg hover:border-gray-300 transition-all duration-200 border border-gray-200"
              >
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="rounded-lg bg-slate-50 p-3">
                      <Clock className="h-6 w-6 text-slate-700" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900 mb-1">Attendance</h3>
                      <p className="text-sm text-gray-500 leading-relaxed">
                        View clock in/out history and daily attendance status.
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-gray-100">
                    <span className="text-xs font-medium text-slate-700 uppercase tracking-wide">
                      View Attendance →
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showOrgChart && (
          <motion.div
            key="org-chart-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          >
            <div className="relative bg-white rounded border border-gray-300 max-w-6xl w-full max-h-[90vh] overflow-auto">
              <button
                onClick={() => setShowOrgChart(false)}
                className="absolute top-3 right-3 z-10 p-1 text-gray-600 hover:text-gray-900 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={`${import.meta.env.BASE_URL}images/GE-HR-F01 Organization_Chart.png`}
                alt="Organization Chart"
                className="w-full h-auto"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}