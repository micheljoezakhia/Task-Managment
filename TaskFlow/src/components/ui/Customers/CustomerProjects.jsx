import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Button } from "../shadcn_components/button";
import ProjectsList from "../Projects/ProjectsList";
import { ArrowLeft } from "lucide-react";
const BASE_URL = import.meta.env.VITE_API_BASE_URL;

export default function CustomerProjects() {
  const navigate = useNavigate();
  const location = useLocation();
  const { customerId } = useParams();
  const customerName = location.state?.name || "Customer";

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!customerId) return;

    setLoading(true);
    fetch(`${BASE_URL}/get_projects_by_customers.php?customer_id=${customerId}`)
      .then((res) => res.json())
      .then((data) => {
        setProjects(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching projects:", err);
        setLoading(false);
      });
  }, [customerId]);

  if (!customerId) return null;

  return (
    <div className="p-6 max-w-7xl mx-auto">
<Button
  variant="ghost"
  size="sm"
  onClick={() => window.history.back()}
  className="mb-4 sm:mb-6 hover:bg-gray-100"
>
  <ArrowLeft className="h-4 w-4 mr-2" />
  Back to Customers
</Button>

      {/* Centered Header */}
      <h2 className="text-2xl font-semibold mb-4 text-gray-900 text-center">
        Projects for {customerName}
      </h2>

      {/* Loading / Projects List */}
      {loading ? (
        <p className="text-gray-600 text-center">Loading projects...</p>
      ) : projects.length === 0 ? (
        <p className="text-gray-500 text-center">No projects found for {customerName}.</p>
      ) : (
        <ProjectsList projects={projects} />
      )}
    </div>
  );
}
