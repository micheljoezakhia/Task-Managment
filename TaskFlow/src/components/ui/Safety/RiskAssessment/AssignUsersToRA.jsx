import React, { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AssignUsersToRA({ raId, teamId, initialSelectedUsers = [], onAssignmentComplete }) {
  const { authHeaders, isAdmin, teamsLed } = useAuth();
  const [users, setUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState(initialSelectedUsers);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [searchTerm, setSearchTerm] = useState(""); // ✅ search term
  const navigate = useNavigate();
  const { t } = useTranslation();
  

useEffect(() => {
  if (!teamId) return;

  fetch(`${BASE_URL}/get_users_per_team.php?team_id=${teamId}`, { headers: authHeaders })
    .then(res => res.json())
    .then(data => {
      const raw = data.users ?? data.user_teams ?? [];
      const normalized = raw.map(u => ({
        id: u.id ?? u.user_id,            // <- normalize id
        username: u.username ?? "",       // <- keep what you display
        team_id: u.team_id,
        team_name: u.team_name,
        is_leader: u.is_leader,
      }));
      setUsers(normalized);
    })
    .catch(() => setError("Failed to load users"));
}, [authHeaders, teamId]);



  const toggleUser = (id) => {
    setSelectedUserIds(prev =>
      prev.includes(id) ? prev.filter(uid => uid !== id) : [...prev, id]
    );
    setError(null);
    setSuccessMsg(null);
  };

  const handleAssign = async () => {
    if (!raId) {
      setError("Risk Assessment ID is missing.");
      return;
    }
    if (selectedUserIds.length === 0) {
      setError("Please select at least one user.");
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch(`${BASE_URL}/assign_users_to_ra.php`, {
        method: "POST",
        headers: { ...authHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ risk_assessment_id: raId, user_ids: selectedUserIds }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setSuccessMsg(data.message || "Users assigned successfully.");
        navigate("/safety");
        if (onAssignmentComplete) onAssignmentComplete();
      } else {
        setError(data.message || "Failed to assign users.");
      }
    } catch {
      setError("Network error, please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!isAdmin && teamsLed.length === 0) {
    return (
      <div className="p-4 bg-yellow-50 text-yellow-800 rounded border border-yellow-200">
        <p>You do not have permission to assign users.</p>
      </div>
    );
  }

  // ✅ filter users by search term
  const filteredUsers = users.filter(user =>
    user.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <section className="mt-6 p-6 border border-gray-300 rounded-lg shadow-sm max-w-md mx-auto bg-white">
      <h2 className="text-xl font-semibold mb-4">
        {t("assign_users_to_risk")}
      </h2>

      {error && (
        <div className="mb-4 p-3 bg-red-100 text-red-700 rounded border border-red-300">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-3 bg-green-100 text-green-700 rounded border border-green-300">
          {successMsg}
        </div>
      )}

      {/* ✅ Search box */}
      <input
        type="text"
        placeholder={t("search_users")}
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
        className="w-full mb-3 px-3 py-2 border rounded-md focus:ring focus:ring-indigo-300 focus:outline-none"
      />

      <fieldset
        className="max-h-60 overflow-y-auto mb-4 border border-gray-200 rounded p-3"
        aria-label={t("select_users_to_assign")}
      >
        {filteredUsers.length === 0 ? (
          <p className="text-gray-500 text-center">{t("no_users_available")}</p>
        ) : (
          filteredUsers.map((user) => (
            <label
              key={user.id}
              className="flex items-center mb-2 cursor-pointer select-none"
              htmlFor={`assign-user-${user.id}`}
            >
              <input
                type="checkbox"
                id={`assign-user-${user.id}`}
                checked={selectedUserIds.includes(user.id)}
                onChange={() => toggleUser(user.id)}
                className="form-checkbox h-5 w-5 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded"
              />
              <span className="ml-3 text-gray-900">{user.username}</span>
            </label>
          ))
        )}
      </fieldset>

      <div className="flex space-x-3">
        <button
          type="button"
          onClick={handleAssign}
          disabled={loading}
          className={`px-5 py-2 rounded-md text-white font-medium transition ${
            loading
              ? "bg-indigo-400 cursor-not-allowed"
              : "bg-zinc-600 hover:bg-zinc-700"
          }`}
        >
          {loading ? t("assigning") : t("assign_users")}
        </button>

        {onAssignmentComplete && (
          <button
            type="button"
            onClick={onAssignmentComplete}
            disabled={loading}
            className="px-5 py-2 rounded-md border bg-gray-300 border-gray-300 text-gray-700 hover:bg-gray-200 transition"
          >
            {t("skip_done")}
          </button>
        )}
      </div>
    </section>
  );
}
