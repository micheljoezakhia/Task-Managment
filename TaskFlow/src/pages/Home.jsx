import React, { useState } from "react";
import PageHero from "@/components/ui/Home/PageHero";
import TodayTasks from "@/components/ui/Home/TodayTasks";
import ProjectSummary from "@/components/ui/Home/ProjectSummary";
import { Button } from "@/components/ui/shadcn_components/button";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import TodayOrders from "@/components/ui/Home/TodayOrders";
import TodayCarBookings from "@/components/ui/Home/TodayCars";
import { useAuth } from "@/hooks/useAuth";
import { Link, useNavigate } from "react-router-dom";
import Notifications from "@/components/ui/Home/Notifications";
import { useTranslation } from "react-i18next";
import TaskStatusSummary from "@/components/ui/Home/TaskStatusSummary";
import AttendanceClockCard from "@/components/ui/Home/AttendanceClockCard";
import { 
  ListTodo, 
  Briefcase, 
  ClipboardList, 
  Calendar, 
  ArrowRight, 
  Star,
  ChevronDown,
  ChevronUp,
  ShoppingCart,
  Car
} from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function Home() {
  const { t } = useTranslation();
  const { isAdmin, userId } = useAuth();
  const navigate = useNavigate();

  // Collapsible states
  const [showProjects, setShowProjects] = useState(false);
  const [showOrders, setShowOrders] = useState(false);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Page Header */}
        <div className="mb-8">
          <PageHero
            title={t("home_welcome_title")}
            description={t("home_welcome_desc")}
          />
        </div>
{userId && (
  <div className="mt-6 flex justify-center">
    <AttendanceClockCard />
  </div>
)}


        {/* Notifications & Admin Button */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-6">
          {userId && <Notifications userId={userId} />}
          
          {isAdmin && (
            <Link to="/admin">
              <Button
                variant="secondary"
                className="px-4 py-2 bg-zinc-700 text-white hover:bg-zinc-800 transition-colors"
              >
                {t("home_admin_panel")}
              </Button>
            </Link>
          )}
        </div>

        <div className="space-y-6">
          {/* Task Manager Section - Always Visible */}
          <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
            <div className="p-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 pb-4 border-b border-gray-200">
                <div className="flex items-start gap-4">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <Calendar className="w-6 h-6 text-slate-700" />
                  </div>
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">
                      {t("daily_logs_title")}
                    </h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Centralized task management and tracking
                    </p>
                  </div>
                </div>
                
                <Link to="/daily-log" className="w-full sm:w-auto">
                  <Button className="bg-slate-800 hover:bg-slate-900 text-white px-6 py-2.5 font-medium rounded-md transition-colors flex items-center justify-center gap-2 w-full sm:w-auto">
                    <span>Tasks</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
              
              {/* Task Status Summary */}
              {userId && (
                <div className="mb-6">
                  <TaskStatusSummary userId={userId} />
                </div>
              )}

              {/* Today's Tasks */}
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <TodayTasks />
              </div>
            </div>
          </div>

          {/* Projects Section - Collapsible */}
          <div className="bg-white rounded-lg border border-gray-200">
            <div 
              onClick={() => setShowProjects(!showProjects)}
              className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-6 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-blue-50 p-2">
                  <Briefcase className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    {t("home_projects_overview")}
                  </h2>
                  <p className="text-sm text-gray-600">
                    View all active projects and their status
                  </p>
                </div>
              </div>
              {showProjects ? (
                <ChevronUp className="w-5 h-5 text-gray-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-500" />
              )}
            </div>

            {showProjects && (
              <div className="border-t border-gray-200 p-6">
                <ProjectSummary />
              </div>
            )}
          </div>

          {/* Orders & Bookings Section - Collapsible */}
          <div className="bg-white rounded-lg border border-gray-200">
            <div 
              onClick={() => setShowOrders(!showOrders)}
              className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-6 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-green-50 p-2">
                  <ClipboardList className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">
                    {t("home_orders_bookings")}
                  </h2>
                  <p className="text-sm text-gray-600">
                    Today's orders and car bookings
                  </p>
                </div>
              </div>
              {showOrders ? (
                <ChevronUp className="w-5 h-5 text-gray-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-500" />
              )}
            </div>

            {showOrders && (
              <div className="border-t border-gray-200 p-6 space-y-6">
                {/* Orders */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <ShoppingCart className="w-5 h-5 text-orange-600" />
                    <h3 className="text-base font-semibold text-gray-900">Today's Orders</h3>
                  </div>
                  <TodayOrders />
                </div>

                {/* Car Bookings */}
                <div className="pt-6 border-t border-gray-200">
                  <div className="flex items-center gap-2 mb-4">
                    <Car className="w-5 h-5 text-indigo-600" />
                    <h3 className="text-base font-semibold text-gray-900">Car Bookings</h3>
                  </div>
                  <TodayCarBookings />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}