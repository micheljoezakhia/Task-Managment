import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import OffersDashboard from "@/components/ui/Offers/OffersDashboard";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

export default function Offers() {
  const { isAdmin, teamIds } = useAuth();

  const canSeeOffers =
    isAdmin || (Array.isArray(teamIds) && teamIds.some((id) => Number(id) === 11));

  if (!canSeeOffers) return <Navigate to="/projects" replace />;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
        <OffersDashboard
          baseUrl={BASE_URL}
          listEndpoint="/get_leads.php"
          addEndpoint="/add_leads.php"
          convertEndpoint="/convert_to_project.php"
        />
      </div>
    </div>
  );
}