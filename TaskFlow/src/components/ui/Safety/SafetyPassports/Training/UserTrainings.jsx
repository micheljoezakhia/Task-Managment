import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/shadcn_components/button";
import { motion } from "framer-motion";
import { ArrowLeft, Filter, Plus, X, Search, Calendar } from "lucide-react";
import AddUserTraining from "./AddUserTraining";
import AddTraining from "./AddTraining";
import PageHero from "@/components/ui/Home/PageHero";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function UserTrainings({ userId }) {
  const location = useLocation();
  const rowRefs = useRef({});
  const highlightId = location.state?.highlightId;
  const { t } = useTranslation();
  const { userId: authUserId } = useAuth();
  const [trainings, setTrainings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAddUserTrainingForm, setShowAddUserTrainingForm] = useState(false);
  const [showAddTrainingForm, setShowAddTrainingForm] = useState(false);

  // filters
  const [filterUser, setFilterUser] = useState("");
  const [filterTraining, setFilterTraining] = useState("");
  const [filterDate, setFilterDate] = useState("");

  const fetchUserId = userId || authUserId;

  const fetchTrainings = () => {
    setLoading(true);
    setError("");
    fetch(`${BASE_URL}/get_user_trainings.php`)
      .then((res) => res.json())
      .then((data) => {
        if (data.user_trainings) {
          setTrainings(data.user_trainings);
        } else {
          setTrainings([]);
          setError("No trainings found.");
        }
      })
      .catch((err) => {
        console.error(err);
        setError("Failed to fetch trainings.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTrainings();
  }, []);

  const filteredTrainings = trainings.filter((t) => {
    return (
      (filterUser === "" ||
        t.username.toLowerCase().includes(filterUser.toLowerCase())) &&
      (filterTraining === "" ||
        t.training_name.toLowerCase().includes(filterTraining.toLowerCase())) &&
      (filterDate === "" || t.date_completed === filterDate)
    );
  });

  useEffect(() => {
    if (highlightId && rowRefs.current[highlightId]) {
      rowRefs.current[highlightId].scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightId, filteredTrainings]);

  if (loading)
    return <p className="text-center text-gray-500 mt-8">Loading trainings...</p>;
  if (error)
    return <p className="text-center text-red-500 mt-8 font-medium">{error}</p>;

  return (
    <div className="p-6 space-y-6 min-h-screen bg-gray-50">
      <PageHero title={t("training_title")} description={t("training_description")} />

      {/* Back Button */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
        <Button
          onClick={() => window.history.back()}
          variant="outline"
          className="border-gray-300 hover:bg-gray-50 font-medium shadow-sm"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Plus className="w-5 h-5 text-gray-600" />
          <h3 className="text-base font-semibold text-gray-900">Quick Actions</h3>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => setShowAddUserTrainingForm((prev) => !prev)}
            className={
              showAddUserTrainingForm
                ? "bg-gray-700 hover:bg-gray-800 text-white font-medium shadow-md"
                : "bg-black hover:bg-gray-900 text-white font-medium shadow-md"
            }
          >
            {showAddUserTrainingForm ? (
              <>
                <X className="w-4 h-4 mr-2" />
                Close User Training Form
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-2" />
                Add User Training
              </>
            )}
          </Button>

          <Button
            onClick={() => setShowAddTrainingForm((prev) => !prev)}
            className={
              showAddTrainingForm
                ? "bg-gray-700 hover:bg-gray-800 text-white font-medium shadow-md"
                : "bg-black hover:bg-gray-900 text-white font-medium shadow-md"
            }
          >
            {showAddTrainingForm ? (
              <>
                <X className="w-4 h-4 mr-2" />
                Close Training Form
              </>
            ) : (
              <>
                <Plus className="w-4 h-4 mr-2" />
                Add New Training
              </>
            )}
          </Button>
        </div>

        {/* Add User Training Form */}
        {showAddUserTrainingForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-4 pt-4 border-t border-gray-200"
          >
            <AddUserTraining onTrainingAdded={fetchTrainings} />
          </motion.div>
        )}

        {/* Add Training Form */}
        {showAddTrainingForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-4 pt-4 border-t border-gray-200"
          >
            <AddTraining onTrainingAdded={fetchTrainings} />
          </motion.div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6 space-y-4">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-5 h-5 text-gray-600" />
          <h3 className="text-base font-semibold text-gray-900">Search & Filters</h3>
        </div>

        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              User
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Filter by user..."
                value={filterUser}
                onChange={(e) => setFilterUser(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
              />
            </div>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Training
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Filter by training..."
                value={filterTraining}
                onChange={(e) => setFilterTraining(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
              />
            </div>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Date
            </label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
              />
            </div>
          </div>

          <div className="flex items-end">
            <Button
              variant="outline"
              onClick={() => {
                setFilterUser("");
                setFilterTraining("");
                setFilterDate("");
              }}
              className="border-gray-300 hover:bg-gray-50 font-medium"
            >
              Clear Filters
            </Button>
          </div>
        </div>

        <div className="pt-4 border-t border-gray-200">
          <p className="text-sm text-gray-600">
            Showing <span className="font-semibold text-gray-900">{filteredTrainings.length}</span> of {trainings.length} trainings
          </p>
        </div>
      </div>

      {/* Trainings Table */}
      <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-6">
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-100">
              <tr>
                <th className="px-4 py-3 border-b border-gray-200 text-xs uppercase tracking-wider font-medium text-gray-700">
                  User
                </th>
                <th className="px-4 py-3 border-b border-gray-200 text-xs uppercase tracking-wider font-medium text-gray-700">
                  Training
                </th>
                <th className="px-4 py-3 border-b border-gray-200 text-xs uppercase tracking-wider font-medium text-gray-700">
                  Date Completed
                </th>
                <th className="px-4 py-3 border-b border-gray-200 text-xs uppercase tracking-wider font-medium text-gray-700">
                  Attachment
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredTrainings.map((t, idx) => {
                const isHighlighted = t.id === highlightId;
                return (
                  <tr
                    key={t.id}
                    ref={(el) => (rowRefs.current[t.id] = el)}
                    className={`${
                      isHighlighted
                        ? "bg-yellow-100 border-2 border-yellow-400 text-yellow-900 font-semibold"
                        : "hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-0"
                    }`}
                  >
                    <td className="px-4 py-3 text-sm text-gray-900">{t.username}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{t.training_name}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">{t.date_completed || "-"}</td>
                    <td className="px-4 py-3 text-sm">
                      {t.attachment ? (
                        <a
                          href={`${BASE_URL}/uploads/${t.attachment}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 hover:underline font-medium"
                        >
                          Download
                        </a>
                      ) : (
                        <span className="text-gray-400">No file</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}