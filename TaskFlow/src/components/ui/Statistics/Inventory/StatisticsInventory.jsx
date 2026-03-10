import PageHero from "@/components/ui/Home/PageHero";
import { Card } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import OrdersAnalytics from "./Orders/OrdersAnalytics";
import ProductsAnalytics from "./Products/ProductAnalytics";
import ProcurementsAnalytics from "./Procurements/ProcurementAnalytics";
import StatisticsFilters from "../StatisticsFilters";
import FilterStatusBar from "../FilterStatusBar";
import {
  Package,
  Boxes,
  ShoppingCart,
  ArrowLeft,
} from "lucide-react";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function StatisticsInventory() {
  const navigate = useNavigate();
  const [section, setSection] = useState("orders");


  // ============================================================================
  // FILTER STATE
  // ============================================================================
const today = new Date().toISOString().slice(0, 10);

const [filters, setFilters] = useState({
  scope: "all",
  scopeId: null,
  teamId: null,
  from: today,
  to: today,
  userMode: "assigned",
});


    useEffect(() => {
    sessionStorage.setItem(
        "inventory_statistics_filters",
        JSON.stringify(filters)
    );
    }, [filters]);
    
    useEffect(() => {
      const stored = sessionStorage.getItem("inventory_statistics_filters");
      if (stored) {
        try {
          setFilters(JSON.parse(stored));
        } catch {
          // ignore corrupted storage
        }
      }
    }, []);

  // ============================================================================
  // TEAMS & USERS STATE
  // ============================================================================
  const [teams, setTeams] = useState([]);
  const [usersInTeam, setUsersInTeam] = useState([]);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(false);

  // ============================================================================
  // FETCH TEAMS (using same logic as Statistics.jsx)
  // ============================================================================
useEffect(() => {
  const fetchTeams = async () => {
    setLoadingTeams(true);
    try {
      const res = await fetch(`${BASE_URL}/get_teams.php`);
      const json = await res.json();
      setTeams(json || []);
    } catch (err) {
      console.error("Teams fetch error:", err);
      setTeams([]);
    } finally {
      setLoadingTeams(false);
    }
  };

  fetchTeams();
}, []);

  // ============================================================================
  // FETCH USERS IN TEAM (using same logic as Statistics.jsx)
  // ============================================================================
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
          // get_users_per_team.php returns {success, user_teams: [...]}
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
<div className="space-y-2">
  <BackButton onClick={() => navigate(-1)} />

  <PageHero
    title="Inventory Statistics"
    description="Deep analytics for inventory operations"
  />
</div>


        {/* FILTERS */}
        <StatisticsFilters
            auth={{}} 
          teams={teams}
          usersInTeam={usersInTeam}
          filters={filters}
          setFilters={setFilters}
          loadingTeams={loadingTeams}
          loadingUsers={loadingUsers}
        />

        <FilterStatusBar
          auth={{ username: "All Users" }}
          filters={filters}
          teams={teams}
          usersInTeam={usersInTeam}
        />

<AnalyticsTabs
  value={section}
  onChange={setSection}
/>


        {/* CONTENT */}
        <Card className="p-6 border border-gray-200/60 shadow-sm min-h-[300px]">
          {section === "orders" && <OrdersAnalytics filters={filters} setFilters={setFilters} />}
          {section === "products" && <ProductsAnalytics filters={filters} />}
          {section === "procurements" && <ProcurementsAnalytics filters={filters} />}

          {section !== "orders" && section !== "products" && section !== "procurements" && (
            <ComingSoon
              title="Coming Soon"
              description="This analytics section is under construction."
            />
          )}
        </Card>
      </div>
    </div>
  );
}

/* ----------------------------- */

function SectionButton({ active, children, onClick }) {
  return (
    <Button
      variant={active ? "default" : "outline"}
      onClick={onClick}
      className="px-5"
    >
      {children}
    </Button>
  );
}

function ComingSoon({ title, description }) {
  return (
    <div className="flex items-center gap-3">
      <div className="p-2 rounded-lg bg-indigo-50">
        <Boxes className="w-5 h-5 text-indigo-600" />
      </div>
      <div>
        <p className="text-lg font-semibold text-gray-900">{title}</p>
        <p className="text-sm text-gray-600">{description}</p>
      </div>
    </div>
  );
}
function AnalyticsTabs({ value, onChange }) {
  const tabs = [
    { key: "orders", label: "Orders", icon: Package },
    { key: "products", label: "Products", icon: Boxes },
    { key: "procurements", label: "Procurements", icon: ShoppingCart },
  ];

  return (
    <div className="flex justify-center">
      <Card
        className="
          inline-flex
          p-1.5
          border border-gray-200/60
          bg-white
          shadow-sm
        "
      >
        <div className="flex gap-1">
          {tabs.map(tab => {
            const active = value === tab.key;
            const Icon = tab.icon;

            return (
              <button
                key={tab.key}
                onClick={() => onChange(tab.key)}
                className={`
                  flex items-center gap-2
                  px-4 py-2
                  rounded-md
                  text-sm font-medium
                  transition-all duration-200
                  ${
                    active
                      ? "bg-gray-900 text-white shadow-sm"
                      : "text-gray-600 hover:bg-gray-100"
                  }
                `}
              >
                <Icon
                  className={`w-4 h-4 ${
                    active ? "text-white" : "text-gray-400"
                  }`}
                />
                {tab.label}
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function BackButton({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="
        inline-flex items-center gap-1.5
        text-sm font-medium text-gray-600
        hover:text-gray-900
        transition-colors
      "
    >
      <ArrowLeft className="w-4 h-4" />
      Back
    </button>
  );
}