import { useState } from "react";
import { Button } from "@/components/ui/shadcn_components/button";
import { Card, CardContent } from "@/components/ui/shadcn_components/card";
import { motion, AnimatePresence } from "framer-motion";
import { 
  PlusCircle, 
  ShieldCheck, 
  Settings, 
  XCircle, 
  FileText, 
  X, 
  Shield, 
  AlertCircle,
  Plus,
  ClipboardList,
  FileWarning,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import HazardAdminPanel from "@/components/ui/Safety/AddHazard";
import RiskAssessmentList from "@/components/ui/Safety/RiskAssessment/RiskAssessmentList";
import UserPTW from "@/components/ui/Safety/PTW/UserPTW";
import IncidentsList from "@/components/ui/Safety/IncidentReport/IncidentList";
import CreatePassport from "@/components/ui/Safety/SafetyPassports/CreatePassport";
import PageHero from "@/components/ui/Home/PageHero";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";

const SafetyDashboard = () => {
  const { userId, isAdmin, teamsLed } = useAuth();
  const { t } = useTranslation();
  const [showHazardAdmin, setShowHazardAdmin] = useState(false);
  const [showCreatePassport, setShowCreatePassport] = useState(false);
  const [showImage, setShowImage] = useState(false);
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [showAdminTools, setShowAdminTools] = useState(false);
  const [showIncidents, setShowIncidents] = useState(false);
  const [view, setView] = useState("risk"); // "risk" or "ptw"
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {/* Page Header */}
        <div className="mb-8">
          <PageHero
            title={t("safety_dashboard_title")}
            description="Manage safety assessments, permits to work, and incidents"
          />
        </div>

        {/* 12 Golden Rules Card */}
        <Card
          onClick={() => setShowImage(true)}
          className="cursor-pointer hover:shadow-lg hover:border-gray-300 transition-all duration-200 border border-gray-200 mb-6"
        >
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="rounded-lg bg-amber-50 p-3">
                <AlertCircle className="h-6 w-6 text-amber-600" />
              </div>

              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 mb-1">
                  12 Golden Rules
                </h3>
                <p className="text-sm text-gray-500 leading-relaxed">
                  View TotalEnergies safety guidelines and best practices.
                </p>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-gray-100">
              <span className="text-xs font-medium text-amber-600 uppercase tracking-wide">
                View Safety Guidelines →
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Image Modal */}
        <AnimatePresence>
          {showImage && (
            <motion.div
              key="safety-image-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            >
              <div className="relative bg-white rounded-lg border border-gray-300 max-w-4xl w-full shadow-2xl">
                <button
                  onClick={() => setShowImage(false)}
                  className="absolute top-2 right-2 p-2 bg-white rounded-full text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors shadow-md"
                >
                  <X className="w-5 h-5" />
                </button>
                <img
                  src={`${import.meta.env.BASE_URL}images/Total.jpg`}
                  alt="Safety Overview"
                  className="w-full h-auto rounded-lg"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Actions Section - Collapsible */}
        <div className="bg-white rounded-lg border border-gray-200 mb-6">
          <div 
            onClick={() => setShowQuickActions(!showQuickActions)}
            className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-6 transition-colors"
          >
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-1">
                Quick Actions
              </h2>
              <p className="text-sm text-gray-600">
                Access safety passports, trainings, and records.
              </p>
            </div>
            {showQuickActions ? (
              <ChevronUp className="w-5 h-5 text-gray-500" />
            ) : (
              <ChevronDown className="w-5 h-5 text-gray-500" />
            )}
          </div>

          <AnimatePresence>
            {showQuickActions && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3 }}
                className="border-t border-gray-200"
              >
                <div className="p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* My Passport - Compact */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/safety/passport/${userId}`);
                      }}
                      className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:shadow-md hover:border-gray-300 transition-all text-left"
                    >
                      <div className="rounded-lg bg-blue-50 p-2">
                        <FileText className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm">My Passport</h3>
                        <p className="text-xs text-gray-500">View your passport</p>
                      </div>
                    </button>

                    {/* My Trainings - Compact */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate("/safety/trainings");
                      }}
                      className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:shadow-md hover:border-gray-300 transition-all text-left"
                    >
                      <div className="rounded-lg bg-purple-50 p-2">
                        <ClipboardList className="h-5 w-5 text-purple-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm">My Trainings</h3>
                        <p className="text-xs text-gray-500">Track certifications</p>
                      </div>
                    </button>

                    {/* All Passports - Compact */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate("/safety/passports");
                      }}
                      className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:shadow-md hover:border-gray-300 transition-all text-left"
                    >
                      <div className="rounded-lg bg-green-50 p-2">
                        <Shield className="h-5 w-5 text-green-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm">All Passports</h3>
                        <p className="text-xs text-gray-500">Browse all records</p>
                      </div>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Admin Tools Section - Collapsible - Only for admins/team leaders */}
        {(isAdmin || (teamsLed && teamsLed.length > 0)) && (
          <div className="bg-white rounded-lg border border-gray-200 mb-6">
            <div 
              onClick={() => setShowAdminTools(!showAdminTools)}
              className="flex items-center justify-between cursor-pointer hover:bg-gray-50 p-6 transition-colors"
            >
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-1">
                  Administrative Tools
                </h2>
                <p className="text-sm text-gray-600">
                  Manage hazards, create passports, and configure settings.
                </p>
              </div>
              {showAdminTools ? (
                <ChevronUp className="w-5 h-5 text-gray-500" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-500" />
              )}
            </div>

            <AnimatePresence>
              {showAdminTools && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3 }}
                  className="border-t border-gray-200"
                >
                  <div className="p-6 space-y-4">
                    {/* Admin Tools Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Hazard Admin */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowHazardAdmin(!showHazardAdmin);
                        }}
                        className={`flex items-center gap-3 p-4 border rounded-lg transition-all text-left ${
                          showHazardAdmin
                            ? "border-gray-900 bg-gray-50"
                            : "border-gray-200 hover:shadow-md hover:border-gray-300"
                        }`}
                      >
                        <div className={`rounded-lg p-2 ${
                          showHazardAdmin ? "bg-gray-900" : "bg-red-50"
                        }`}>
                          <Settings className={`h-5 w-5 ${
                            showHazardAdmin ? "text-white" : "text-red-600"
                          }`} />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900 text-sm">
                            {showHazardAdmin ? "Close Hazard Admin" : "Hazard Admin"}
                          </h3>
                          <p className="text-xs text-gray-500">
                            {showHazardAdmin ? "Click to close" : "Manage hazards"}
                          </p>
                        </div>
                      </button>

                      {/* Create Passport */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowCreatePassport(!showCreatePassport);
                        }}
                        className={`flex items-center gap-3 p-4 border rounded-lg transition-all text-left ${
                          showCreatePassport
                            ? "border-gray-900 bg-gray-50"
                            : "border-gray-200 hover:shadow-md hover:border-gray-300"
                        }`}
                      >
                        <div className={`rounded-lg p-2 ${
                          showCreatePassport ? "bg-gray-900" : "bg-indigo-50"
                        }`}>
                          <PlusCircle className={`h-5 w-5 ${
                            showCreatePassport ? "text-white" : "text-indigo-600"
                          }`} />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900 text-sm">
                            {showCreatePassport ? "Close Create Passport" : "Create Passport"}
                          </h3>
                          <p className="text-xs text-gray-500">
                            {showCreatePassport ? "Click to close" : "Issue passports"}
                          </p>
                        </div>
                      </button>
                    </div>

                    {/* Collapsible Panels */}
                    <AnimatePresence>
                      {showHazardAdmin && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.3 }}
                          className="border border-gray-200 rounded-lg p-4"
                        >
                          <div className="flex items-center gap-2 mb-4">
                            <Settings className="w-5 h-5 text-gray-600" />
                            <h3 className="text-base font-semibold text-gray-900">Hazard Administration</h3>
                          </div>
                          <HazardAdminPanel />
                        </motion.div>
                      )}

                      {showCreatePassport && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.3 }}
                          className="border border-gray-200 rounded-lg p-4"
                        >
                          <div className="flex items-center gap-2 mb-4">
                            <Plus className="w-5 h-5 text-gray-600" />
                            <h3 className="text-base font-semibold text-gray-900">Create Safety Passport</h3>
                          </div>
                          <CreatePassport />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Incidents Section - Collapsible - Only for admins/team leaders */}
        {(isAdmin || (teamsLed && teamsLed.length > 0)) && (
          <div className="bg-white rounded-lg border border-gray-200 mb-6">
            <div className="p-6">
              <IncidentsList />
            </div>
          </div>
        )}

        {/* Safety Records Section - Main Focus */}
        <div className="space-y-6">
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-2">
                  Safety Records
                </h2>
                <p className="text-sm text-gray-600">
                  View risk assessments and permits to work.
                </p>
              </div>

              {/* View Toggle */}
              <div className="inline-flex items-center bg-gray-100 rounded-lg p-1 shadow-sm">
                <button
                  onClick={() => setView("risk")}
                  className={`
                    px-4 py-2 text-sm font-medium rounded-md transition-all duration-200
                    ${view === "risk" 
                      ? "bg-gray-900 text-white shadow-sm" 
                      : "text-gray-700 hover:text-gray-900 hover:bg-gray-50"
                    }
                  `}
                >
                  Risk Assessments
                </button>
                <button
                  onClick={() => setView("ptw")}
                  className={`
                    px-4 py-2 text-sm font-medium rounded-md transition-all duration-200
                    ${view === "ptw" 
                      ? "bg-gray-900 text-white shadow-sm" 
                      : "text-gray-700 hover:text-gray-900 hover:bg-gray-50"
                    }
                  `}
                >
                  PTW
                </button>
              </div>
            </div>
          </div>

          {/* Records List */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <AnimatePresence mode="wait">
              {view === "risk" && (
                <motion.div
                  key="risk-list"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <RiskAssessmentList />
                </motion.div>
              )}

              {view === "ptw" && (
                <motion.div
                  key="ptw-list"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                >
                  <UserPTW />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SafetyDashboard;