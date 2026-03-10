import React, { useEffect, useState } from "react";
import TeamCard from "./TeamCard";
import ProjectProgressBar from "./ProjectProgressBar";
import { useAuth } from "@/hooks/useAuth";
import { useTranslation } from "react-i18next";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function TeamsList({ projectId, onSelectTeam }) {
  const { t } = useTranslation();
  const { isAdmin, teamIds } = useAuth();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // projectProgress: number when calculable, null when no progress data yet
  const [projectProgress, setProjectProgress] = useState(null);
const [hideNoTasks, setHideNoTasks] = useState(false);
const displayedTeams = hideNoTasks
  ? teams.filter((team) => team.team_progress !== null)
  : teams;

  useEffect(() => {
    if (!projectId) return;
    setLoading(true);

    const teamIdsParam = !isAdmin && teamIds.length > 0 ? `&team_ids=${teamIds.join(",")}` : "";

    fetch(`${BASE_URL}/get_project_teams.php?project_id=${projectId}${teamIdsParam}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.error) {
          setError(data.error);
          setTeams([]);
          setProjectProgress(null);
        } else {
          setTeams(data || []);
          setError(null);

          // Only include teams that have a numeric team_progress
          const progressTeams = (data || []).filter(
            (team) => team.team_progress !== null && team.team_progress !== undefined
          );

          if (progressTeams.length > 0) {
            const sum = progressTeams.reduce((acc, team) => acc + (Number(team.team_progress) || 0), 0);
            const avg = sum / progressTeams.length;
            setProjectProgress(Math.round(avg));
          } else {
            // No team has progress yet (all are null) → do not calculate project progress
            setProjectProgress(null);
          }
        }
        setLoading(false);
      })
      .catch(() => {
        setError("Failed to fetch teams");
        setTeams([]);
        setProjectProgress(null);
        setLoading(false);
      });
  }, [projectId, isAdmin, teamIds]);

  if (loading) return <div>Loading teams...</div>;
  if (error) return <div className="text-red-600">{error}</div>;

  return (
    <div className="w-full">
      {/* Project Progress - Hero Section */}
      <div className="mb-8 mx-auto max-w-md bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-800 dark:to-gray-900 rounded-xl p-8 border border-gray-200 dark:border-gray-700 shadow-sm">
        <h2 className="text-center text-lg font-semibold text-gray-800 dark:text-gray-200 mb-2">
          {t("project_progress")}
        </h2>

        {projectProgress === null ? (
          <div className="text-center">
            <p className="text-sm text-gray-600 dark:text-gray-400">
            Tasks have not been added to teams yet.
            </p>
            {/* optional: show a dim progress bar at 0 */}
            <div className="mt-4">
              <ProjectProgressBar progress={0} muted />
            </div>
          </div>
        ) : (
          <ProjectProgressBar progress={projectProgress} />
        )}
      </div>
<div className="mb-6 flex justify-center">
  <div className="inline-flex items-center gap-3 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-2.5 shadow-sm">
    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
      Show All Teams
    </span>
    <button
      onClick={() => setHideNoTasks(!hideNoTasks)}
      className={`
        relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900
        ${hideNoTasks ? 'bg-blue-600' : 'bg-gray-300 dark:bg-gray-600'}
      `}
      role="switch"
      aria-checked={hideNoTasks}
    >
      <span
        className={`
          inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ease-in-out
          ${hideNoTasks ? 'translate-x-6' : 'translate-x-1'}
        `}
      />
    </button>
    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
      Hide Teams With No Tasks
    </span>
  </div>
</div>

      {teams.length === 0 && <p className="text-center">No teams found for this Project</p>}
<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 max-w-[1000px] mx-auto px-4">
  {displayedTeams.map((team) => (
    <TeamCard
      key={team.id}
      team={team}
      progress={team.team_progress ?? null}
      projectId={projectId}
      isMine={teamIds.includes(Number(team.id))}
      onClick={() => onSelectTeam && onSelectTeam(team)}
    />
  ))}
</div>

    </div>
  );
}
