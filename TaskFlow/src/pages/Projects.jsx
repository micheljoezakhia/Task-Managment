import React, { useState, useEffect } from "react";
import AddProjectForm from "@/components/ui/Projects/AddProject";
import ProjectsList from "@/components/ui/Projects/ProjectsList";
import TeamsList from "@/components/ui/Projects/TeamsList";
import TasksWithSubtasks from "@/components/ui/Projects/Tasks";
import PageHero from "@/components/ui/Home/PageHero";
import { useAuth } from "@/hooks/useAuth";
import ProjectInfo from "@/components/ui/Projects/ProjectInfo";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

const BASE_URL = import.meta.env.VITE_API_BASE_URL;

const STORAGE_KEYS = {
  project: "selectedProjectId",
  team: "selectedTeamId",
};

export default function Projects() {
  const location = useLocation();
  const { t } = useTranslation();
  const { isAdmin, userId, teamsLed, teamIds } = useAuth();
  
  // ---------------- Projects state ----------------
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [highlightTaskId, setHighlightTaskId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshProjects, setRefreshProjects] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  /* ------- Fetch PROJECTS ------- */
  useEffect(() => {
    setIsLoading(true);

    const fetchOptions = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAdmin, teamIds }),
    };

    Promise.all([
      fetch(`${BASE_URL}/get_projects.php`, fetchOptions).then((res) => res.json()),
      fetch(`${BASE_URL}/get_teams.php`).then((res) => res.json()),
    ])
      .then(([projectsData, teamsData]) => {
        if (!projectsData.error) setProjects(projectsData.projects || []);
        if (!teamsData.error) setTeams(teamsData);

        if (!location.state) {
          setSelectedProject(null);
          setSelectedTeam(null);
          localStorage.removeItem(STORAGE_KEYS.project);
          localStorage.removeItem(STORAGE_KEYS.team);
        }
      })
      .catch((err) => console.error("Fetch error:", err))
      .finally(() => setIsLoading(false));
  }, [refreshProjects, isAdmin, teamIds, location.state]);

  useEffect(() => {
    if (!location.state || projects.length === 0 || teams.length === 0) return;

    const { projectId, teamId, taskId } = location.state;

    const pid = projectId != null ? Number(projectId) : null;
    const tid = teamId != null ? Number(teamId) : null;
    const tidSafe = Number.isNaN(tid) ? null : tid;

    if (pid) {
      const proj = projects.find((p) => Number(p.id) === pid);
      if (proj) {
        setSelectedProject(proj);
      }
    }

    if (tidSafe) {
      const teamObj = teams.find((t) => Number(t.id) === tidSafe);
      if (teamObj) {
        setSelectedTeam(teamObj);
      }
    }

    if (taskId) {
      setHighlightTaskId(Number(taskId));
    }
  }, [location.state, projects, teams]);

  const filteredProjects = projects.filter((project) =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  function handleSelectProject(project) {
    setSelectedProject(project);
    setSelectedTeam(null);
    localStorage.setItem(STORAGE_KEYS.project, project.id.toString());
    localStorage.removeItem(STORAGE_KEYS.team);
  }

  function handleSelectTeam(team) {
    setSelectedTeam(team);
    localStorage.setItem(STORAGE_KEYS.team, team.id.toString());
  }

  function handleBackToProjects() {
    setSelectedProject(null);
    setSelectedTeam(null);
    localStorage.removeItem(STORAGE_KEYS.project);
    localStorage.removeItem(STORAGE_KEYS.team);
  }

  function handleBackToTeams() {
    setSelectedTeam(null);
    localStorage.removeItem(STORAGE_KEYS.team);
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-gray-900 border-r-transparent mb-4"></div>
          <p className="text-gray-600 text-lg">{t("loading")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        {!selectedProject && (
          <div className="space-y-6 lg:space-y-8">
            <PageHero title={t("projects_title")} description={t("projects_subtitle")} />
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6">
              <AddProjectForm onProjectAdded={() => setRefreshProjects((prev) => !prev)} />
            </div>
            <ProjectsList
              projects={filteredProjects}
              onSelectProject={handleSelectProject}
              onProjectUpdated={() => setRefreshProjects((prev) => !prev)}
            />
          </div>
        )}

        {selectedProject && !selectedTeam && (
          <div className="space-y-6 lg:space-y-8">
            <Button variant="ghost" size="sm" onClick={handleBackToProjects} className="mb-4 sm:mb-6 hover:bg-gray-100">
              <ArrowLeft className="h-4 w-4 mr-2" />
              {t("back_to_projects")}
            </Button>
            <div className="bg-white rounded-xl shadow-sm p-6 sm:p-8 lg:p-10">
              <div className="max-w-3xl mx-auto text-center mb-8">
                <ProjectInfo project={selectedProject} />
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-8 lg:mb-10 text-zinc-800 text-center">
                {t("all_teams")}
              </h1>
              <TeamsList projectId={selectedProject.id} onSelectTeam={handleSelectTeam} />
            </div>
          </div>
        )}

        {selectedProject && selectedTeam && (
          <div className="space-y-6 lg:space-y-8">
            <Button variant="ghost" size="sm" onClick={handleBackToTeams} className="mb-4 sm:mb-6 hover:bg-gray-100">
              <ArrowLeft className="h-4 w-4 mr-2" />
              {t("back_to_teams")}
            </Button>
            <div className="bg-white rounded-xl shadow-sm p-6 sm:p-8 text-center">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-zinc-900 mb-2">
                {t("tasks_for")} {selectedTeam.name}
              </h1>
              <p className="text-gray-600 text-xl sm:text-lg">
                {t("in_project")} {selectedProject.name}
              </p>
            </div>
            <details className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-hidden">
              <summary className="cursor-pointer px-6 py-4 bg-gradient-to-r from-gray-50 to-gray-100 hover:from-gray-100 hover:to-gray-200 transition-all border-b border-gray-200 flex justify-between items-center">
                <span className="font-semibold text-gray-900">Project Details</span>
                <span className="text-sm text-gray-500">Click to expand</span>
              </summary>
              <div className="px-6 py-6 sm:px-8 sm:py-8">
                <ProjectInfo project={selectedProject} />
              </div>
            </details>
            <div className="bg-white rounded-xl shadow-sm p-4 sm:p-6 lg:p-8">
              <TasksWithSubtasks projectId={selectedProject.id} teamId={selectedTeam.id} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}