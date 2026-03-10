import React, { useEffect, useState } from "react";
import { Crown } from "lucide-react";
import { toast } from "sonner";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TeamUsersOverview() {
  const [teams, setTeams] = useState([]);
  const [teamUsers, setTeamUsers] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    const teamsFetch = fetch(`${BASE_URL}/get_teams.php`).then((res) => res.json());
    const userTeamsFetch = fetch(`${BASE_URL}/get_user_teams.php`).then((res) => res.json());

    Promise.all([teamsFetch, userTeamsFetch])
      .then(([teamsData, userTeamsData]) => {
        const allTeams = Array.isArray(teamsData) ? teamsData : [];
        setTeams(allTeams);

        const teamUsersMap = {};
        (userTeamsData.user_teams || []).forEach((ut) => {
          if (!teamUsersMap[ut.team_id]) teamUsersMap[ut.team_id] = [];
          teamUsersMap[ut.team_id].push({
            id: ut.user_id,
            username: ut.username,
            isLeader: ut.is_leader === "1" || ut.is_leader === 1,
          });
        });
        setTeamUsers(teamUsersMap);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const removeUserFromTeam = (userId, teamId) => {
    if (!confirm("Remove this user from the team?")) return;

    // Optimistic UI update
    setTeamUsers((prev) => ({
      ...prev,
      [teamId]: prev[teamId].filter((u) => u.id !== userId),
    }));

    // Backend request
    fetch(`${BASE_URL}/remove_user_from_team.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: userId, team_id: teamId }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!data.success) {
          toast.error("Failed to remove user from team");
          // Optionally revert UI change
        }
      })
      .catch(() => toast.error("Network error"));
  };

  const renderUsers = (users, teamId) => {
    if (users.length === 0)
      return <p className="text-slate-400 text-sm italic">No users assigned</p>;

    const leaders = users.filter((u) => u.isLeader);
    const members = users.filter((u) => !u.isLeader);

    const renderUserItem = (user, isLeader = false) => (
      <div
        key={user.id}
        className={`flex items-center justify-between px-3 py-2 rounded-lg border transition-colors ${
          isLeader
            ? "bg-amber-50 border-amber-200 hover:bg-amber-100"
            : "bg-slate-50 border-slate-200 hover:bg-blue-50"
        }`}
      >
        <span className={`font-medium ${isLeader ? "text-amber-900" : "text-slate-800"}`}>
          {user.username}
        </span>
        <div className="flex items-center gap-2">
          {isLeader && <Crown className="w-4 h-4 text-amber-500" title="Team Leader" />}
          <button
            type="button"
            onClick={() => removeUserFromTeam(user.id, teamId)}
            className="text-red-700 font-bold px-2 py-0.5 rounded-md bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
            title="Remove user from team"
          >
            -
          </button>
        </div>
      </div>
    );

    return (
      <div className="flex flex-col gap-2 max-h-60 overflow-auto pr-1">
        {leaders.map((user) => renderUserItem(user, true))}
        {members.map((user) => renderUserItem(user))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-bold text-slate-900">Teams Overview</h2>
      {loading ? (
        <p className="text-slate-500">Loading teams and users...</p>
      ) : teams.length === 0 ? (
        <p className="text-red-500">No teams available.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teams.map((team) => {
            const usersInTeam = teamUsers[team.id] || [];
            return (
              <div
                key={team.id}
                className="bg-white rounded-2xl shadow-lg border border-slate-200 p-5 flex flex-col justify-between hover:shadow-xl transition-shadow duration-300"
              >
                <h3 className="text-xl font-semibold text-slate-800 mb-4">{team.name}</h3>
                {team.description && (
                  <p className="text-sm text-slate-500 mb-3">{team.description}</p>
                )}
                {renderUsers(usersInTeam, team.id)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
