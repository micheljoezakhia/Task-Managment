import { useEffect } from "react";
import { useState,  } from "react";
import { useAuth} from "@/hooks/useAuth";
import PageHero from "@/components/ui/Home/PageHero";
import StatisticsFilters from "@/components/ui/Statistics/StatisticsFilters";
import FilterStatusBar from "@/components/ui/Statistics/FilterStatusBar";

import TasksStatsCard from "@/components/ui/Statistics/TaskStats";
import ProjectsStatsCard from "@/components/ui/Statistics/ProjectStatsCard";
import AfterSalesStatsCard from "@/components/ui/Statistics/AfterSalesStatsCard";
import DistributionsStatsCard from "@/components/ui/Statistics/DistributionsStatsCard";
import InventoryStatsCard from "@/components/ui/Statistics/InventoryStatsCard";
import CarsStatsCard from "@/components/ui/Statistics/CarsStatsCard";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

const Statistics = () => {
  const auth = useAuth();
  const [teams, setTeams] = useState([]);
  const [usersInTeam, setUsersInTeam] = useState([]); // 🔹 Users in selected team
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(true); 
  
  // 🔹 Initial filters
const [filters, setFilters] = useState({
  scope: "all",
  scopeId: null,
  teamId: null,
  userMode: "assigned",
  dateField: "created_at",
  from: new Date().toISOString().slice(0, 10),
  to: new Date().toISOString().slice(0, 10),
});


  // 🔹 Fetch teams based on user role
  useEffect(() => {
    const fetchTeams = async () => {
      setLoadingTeams(true);
      try {
        const url = `${BASE_URL}/get_teams.php`;
        const response = await fetch(url);
        const json = await response.json();
            setTeams(json || []);
      } catch (err) {
        console.error("Teams fetch error:", err);
        setTeams([]);
      } finally {
        setLoadingTeams(false);
      }
    };

    fetchTeams();
  }, [auth.userId, auth.isAdmin]);

  // 🔹 NEW: Fetch users when a team is selected
  useEffect(() => {
    const fetchUsersInTeam = async () => {
      // Only fetch if we have a teamId selected
      if (!filters.teamId) {
        setUsersInTeam([]);
        return;
      }

      setLoadingUsers(true);
      try {
        const response = await fetch(`${BASE_URL}/get_users_per_team.php?team_id=${filters.teamId}`);
        const json = await response.json();
        
        if (json.success) {
          // get_team_users.php returns {success, user_teams: [...]}
          const teamUsers = json.user_teams || [];
          
          // Map to simpler format
          const mappedUsers = teamUsers.map(u => ({
            id: u.user_id,
            username: u.username,
            isLeader: u.is_leader === "1" || u.is_leader === 1,
          }));
          
          setUsersInTeam(mappedUsers);
        }
      } catch (err) {
        console.error("Users in team fetch error:", err);
        setUsersInTeam([]);
      } finally {
        setLoadingUsers(false);
      }
    };

    fetchUsersInTeam();
  }, [filters.teamId]);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <PageHero
          title="Statistics"
          description="Analytics and insights across projects, tasks, inventory, and operations"
        />

        {/* 🔹 GLOBAL FILTERS */}
        <StatisticsFilters
          auth={auth}
          teams={teams}
          usersInTeam={usersInTeam}
          filters={filters}
          setFilters={setFilters}
          loadingTeams={loadingTeams}
          loadingUsers={loadingUsers}
        />

        {/* 🔹 FILTER STATUS BAR */}
        <FilterStatusBar
          auth={auth}
          filters={filters}
          teams={teams}
          usersInTeam={usersInTeam}
        />

        {/* Stats grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          
          <ProjectsStatsCard filters={filters} />
          <DistributionsStatsCard filters={filters} />
          <AfterSalesStatsCard filters={filters} />
          <TasksStatsCard filters={filters} />
          <InventoryStatsCard filters={filters} />
          <CarsStatsCard filters={filters} />
        </div>
      </div>
    </div>
  );
};

export default Statistics;