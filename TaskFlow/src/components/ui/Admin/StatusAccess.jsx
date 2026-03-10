import React, { useEffect, useState } from "react";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const statuses = [
  "Pending",
  "Negotiations",
  "Won",
  "Completed",
  "Lost",
];

export default function StatusAccessAdmin() {
  const [teams, setTeams] = useState([]);
  const [entries, setEntries] = useState([]);
  const [newStatus, setNewStatus] = useState(statuses[0]);
  const [newTeamId, setNewTeamId] = useState("");

  // Fetch teams on mount
  useEffect(() => {
    fetch(`${BASE_URL}/get_teams.php`)
      .then((res) => res.json())
      .then((data) => {
        setTeams(data);
        if (data.length > 0) setNewTeamId(data[0].id);
      });
  }, []);

  // Fetch status access entries
  const fetchEntries = () => {
    fetch("/api/status_access.php?action=list")
      .then((res) => res.json())
      .then((data) => setEntries(data));
  };

  useEffect(() => {
    fetchEntries();
  }, []);

  // Add new entry
  const addEntry = () => {
    if (!newTeamId) return toast.error("Please select a team");
    fetch("/api/status_access.php?action=add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus, team_id: newTeamId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          fetchEntries();
        } else {
          toast.error("Failed to add entry");
        }
      });
  };

  // Delete entry
  const deleteEntry = (id) => {
    fetch(`/api/status_access.php?action=delete&id=${id}`, {
      method: "DELETE",
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          fetchEntries();
        } else {
          toast.error("Failed to delete entry");
        }
      });
  };

  return (
    <div className="max-w-3xl mx-auto p-4 bg-white rounded shadow">
      <h2 className="text-xl font-bold mb-4">Status Access Control</h2>

      {/* Add Entry */}
      <div className="flex space-x-4 mb-6 items-center">
        <select
          value={newStatus}
          onChange={(e) => setNewStatus(e.target.value)}
          className="border rounded px-3 py-1"
        >
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={newTeamId}
          onChange={(e) => setNewTeamId(e.target.value)}
          className="border rounded px-3 py-1"
        >
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>

        <button
          onClick={addEntry}
          className="bg-blue-600 text-white px-4 py-1 rounded hover:bg-blue-700"
        >
          Add
        </button>
      </div>

      {/* Entries Table */}
      <table className="w-full border-collapse border border-gray-200">
        <thead>
          <tr className="bg-gray-100">
            <th className="border border-gray-300 p-2 text-left">Status</th>
            <th className="border border-gray-300 p-2 text-left">Team</th>
            <th className="border border-gray-300 p-2 text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(({ id, status, team_name }) => (
            <tr key={id} className="hover:bg-gray-50">
              <td className="border border-gray-300 p-2">{status}</td>
              <td className="border border-gray-300 p-2">{team_name}</td>
              <td className="border border-gray-300 p-2 text-center">
                <button
                  onClick={() => deleteEntry(id)}
                  className="text-red-600 hover:underline"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
          {entries.length === 0 && (
            <tr>
              <td
                colSpan={3}
                className="border border-gray-300 p-2 text-center text-gray-500"
              >
                No entries found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
