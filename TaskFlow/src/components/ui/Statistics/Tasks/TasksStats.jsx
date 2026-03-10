// TasksStats.jsx
import PageHero from "@/components/ui/Home/PageHero";
import { Button } from "@/components/ui/shadcn_components/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import TaskStatusDistribution from "./TaskStatusDistribution";
import TaskCompletionTrends from "./TaskCompletionTrends";
import OverdueTasksAnalysis from "./OverdueTasksAnalysis";
import UserWorkloadDistribution from "./UserWorkloadDistribution";
import AvgTaskCompletionTime from "./AvgTaskCompletionTime";
export default function TasksStats() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <PageHero
          title="Tasks Statistics"
          description="Comprehensive analytics and insights for your tasks."
        />
        
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>

        {/* 1. Status Distribution stays at the top */}
        <TaskStatusDistribution />

        {/* 2. Grid for Trends and Future Component */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <TaskCompletionTrends />
          <OverdueTasksAnalysis />
          <UserWorkloadDistribution/>
          <AvgTaskCompletionTime/>
        </div>
      </div>
    </div>
  );
}