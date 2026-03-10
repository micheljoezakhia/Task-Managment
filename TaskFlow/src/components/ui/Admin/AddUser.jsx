import React, { useState, useEffect } from "react";
import { Users, Crown } from "lucide-react";
import { Button } from "@/components/ui/shadcn_components/button";
import TeamUsersOverview from "./TeamUsersOverview";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function AdminAddUser() {
  const [allUsers, setAllUsers] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [teams, setTeams] = useState([]);
  const [selectedTeams, setSelectedTeams] = useState({});
  const [message, setMessage] = useState("");
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  useEffect(() => {
    // Load teams
    fetch(`${BASE_URL}/get_teams.php`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setTeams(data);
        else if (data.teams) setTeams(data.teams);
        else setTeams([]);
      })
      .catch(() => setMessage("Failed to load teams"))
      .finally(() => setLoadingTeams(false));

    // Load all users
    fetch(`${BASE_URL}/get_users.php`)
      .then((res) => res.json())
      .then((data) => {
        if (data.users) setAllUsers(data.users);
        else setAllUsers([]);
      })
      .catch(() => setMessage("Failed to load users"));
  }, []);

  useEffect(() => {
    if (!searchInput.trim()) {
      setFilteredUsers(allUsers);
      return;
    }
    const filtered = allUsers.filter((user) =>
      user.username.toLowerCase().includes(searchInput.toLowerCase())
    );
    setFilteredUsers(filtered);
  }, [searchInput, allUsers]);

  const selectUser = (user) => {
    setSelectedUser(user);
    setUsername(user.username);
    setPassword("");
    setSearchInput(user.username);

    if (user.teams && Array.isArray(user.teams)) {
      const preselected = {};
      user.teams.forEach((team) => {
        preselected[team.team_id] = {
          assigned: true,
          isLeader: team.is_leader === 1,
        };
      });
      setSelectedTeams(preselected);
    } else {
      setSelectedTeams({});
    }
  };

  const resetForm = () => {
    setSelectedUser(null);
    setUsername("");
    setPassword("");
    setSelectedTeams({});
    setSearchInput("");
    setFilteredUsers(allUsers);
    setMessage("");
  };

  const handleTeamChange = (teamId, field, value) => {
    setSelectedTeams((prev) => ({
      ...prev,
      [teamId]: {
        assigned: field === "assigned" ? value : prev[teamId]?.assigned || false,
        isLeader: field === "isLeader" ? value : prev[teamId]?.isLeader || false,
      },
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const teamsToSend = Object.entries(selectedTeams)
      .filter(([, val]) => val.assigned)
      .map(([teamId, val]) => ({
        team_id: parseInt(teamId),
        is_leader: val.isLeader,
      }));

    if (!username.trim() || (!selectedUser && !password.trim()) || teamsToSend.length === 0) {
      setMessage("Please fill all fields and assign at least one team.");
      return;
    }

    setSubmitting(true);
    setMessage("");

    const url = selectedUser ? `${BASE_URL}/edit_user.php` : `${BASE_URL}/add_user.php`;
    const body = JSON.stringify({
      id: selectedUser?.id,
      username,
      password,
      teams: teamsToSend,
    });

    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setMessage("✅ User saved successfully!");
          resetForm();
          fetch(`${BASE_URL}/get_users.php`)
            .then((res) => res.json())
            .then((data) => {
              if (data.users) setAllUsers(data.users);
            });
        } else {
          setMessage("❌ Error: " + (data.error || "Unknown error"));
        }
      })
      .catch(() => setMessage("❌ Network error"))
      .finally(() => setSubmitting(false));
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-8 h-8 bg-gradient-to-br from-purple-600 to-purple-700 rounded-lg flex items-center justify-center">
          <Users className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-slate-900">User Management</h1>
          <p className="text-slate-500 text-sm">Create and edit user accounts</p>
        </div>
      </div>

      {message && (
        <div className={`px-4 py-3 rounded-lg ${
          message.startsWith("✅") 
            ? "bg-green-50 text-green-800 border border-green-200" 
            : "bg-red-50 text-red-800 border border-red-200"
        }`}>
          {message}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h3 className="text-xl font-semibold text-slate-900 mb-4">Users List</h3>
        
        <input
          type="text"
          placeholder="Search users..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors mb-4"
        />

        <div className="max-h-64 overflow-auto border border-slate-200 rounded-lg">
          {filteredUsers.length === 0 ? (
            <p className="p-4 text-slate-500">No users found.</p>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <th className="px-4 py-3 border-b border-slate-200 font-medium text-slate-700">Username</th>
                  <th className="px-4 py-3 border-b border-slate-200 font-medium text-slate-700">Teams</th>
                  <th className="px-4 py-3 border-b border-slate-200 font-medium text-slate-700">Team Leader</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr
                    key={user.id}
                    className="cursor-pointer hover:bg-blue-50 transition-colors"
                    onClick={() => selectUser(user)}
                  >
                    <td className="px-4 py-3 border-b border-slate-100 font-medium">{user.username}</td>
                    <td className="px-4 py-3 border-b border-slate-100">
                      {user.teams && user.teams.length > 0
                        ? user.teams.map((team) => team.name).join(", ")
                        : "-"}
                    </td>
                    <td className="px-4 py-3 border-b border-slate-100">
                      {user.teams && user.teams.length > 0 ? (
                        user.teams
                          .filter((team) => parseInt(team.is_leader) === 1)
                          .map((team) => (
                            <span key={team.team_id} className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-xs px-2 py-1 rounded-full mr-1">
                              <Crown className="w-3 h-3" />
                              {team.name}
                            </span>
                          ))
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-sm border p-6 space-y-6">
        <h3 className="text-xl font-semibold text-slate-900">
          {selectedUser ? "Edit User" : "Create New User"}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Username</label>
            <input
              type="text"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
              required
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              {selectedUser ? "New Password (optional)" : "Password"}
            </label>
            <input
              type="password"
              placeholder={selectedUser ? "Leave blank to keep old password" : "Enter password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
            />
          </div>
        </div>

        <div>
          <h4 className="text-lg font-medium text-slate-900 mb-3">Assign Teams</h4>
          {loadingTeams ? (
            <p className="text-slate-500">Loading teams...</p>
          ) : teams.length === 0 ? (
            <p className="text-red-500">No teams available.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-auto border border-slate-200 rounded-lg p-4">
              {teams.map((team) => {
                const sel = selectedTeams[team.id] || { assigned: false, isLeader: false };
                return (
                  <div key={team.id} className="flex items-center justify-between bg-slate-50 p-3 rounded-lg">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sel.assigned}
                        onChange={(e) => handleTeamChange(team.id, "assigned", e.target.checked)}
                        disabled={submitting}
                        className="w-4 h-4 text-blue-600 rounded"
                      />
                      <span className="text-slate-800 font-medium">{team.name}</span>
                    </label>

                    {sel.assigned && (
                      <label className="flex items-center gap-2 cursor-pointer text-amber-700">
                        <input
                          type="checkbox"
                          checked={sel.isLeader}
                          onChange={(e) => handleTeamChange(team.id, "isLeader", e.target.checked)}
                          disabled={submitting}
                          className="w-4 h-4"
                        />
                        <Crown className="w-4 h-4" />
                        <span className="text-sm">Leader</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex gap-3">
          <Button type="submit" disabled={submitting} className="flex-1">
            {submitting ? (selectedUser ? "Updating..." : "Creating...") : selectedUser ? "Update User" : "Create User"}
          </Button>
          {selectedUser && (
            <Button type="button" variant="outline" onClick={resetForm} className="px-6">
              Cancel
            </Button>
          )}
        </div>
      </form>
        <div className="mt-10">
          <TeamUsersOverview />
        </div>

    </div>
  );
}