import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import AdminAddUser from "@/components/ui/Admin/AddUser";
import TaskTemplateAdmin from "@/components/ui/Admin/TaskTemplate";
import AdminCustomers from "@/components/ui/Admin/AdminCustomer";
import { Lock } from "lucide-react";
import AdminCars from "@/components/ui/Admin/AdminCars";
import { Card } from "@/components/ui/shadcn_components/card";
import { Button } from "@/components/ui/shadcn_components/button";
import { Users, Car, ListTodo, FolderKanban, ArrowLeft, User } from "lucide-react";

export default function AdminPage() {
  const [selectedSection, setSelectedSection] = useState(null);
  const navigate = useNavigate(); 

  const renderSection = () => {
    switch (selectedSection) {
      case "users":
        return <AdminAddUser />;
      case "cars":
        return <AdminCars />;
      case "templates":
        return <TaskTemplateAdmin />;
      case "customers":
        return <AdminCustomers />;
      default:
        return null;
    }
  };

  if (selectedSection) {
    return (
      <div className="p-6 space-y-4 rounded-md">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSelectedSection(null)}
          className="mb-4 sm:mb-6 hover:bg-gray-100"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Admin Dashboard
        </Button>
        {renderSection()}
      </div>
    );
  }

  const cardStyle =
    "cursor-pointer hover:shadow-xl hover:scale-[1.02] transition-all bg-white rounded-xl border border-gray-200 p-6 flex flex-col items-center text-center space-y-3";

  return (
    <div className="p-8">
      {/* Back Button */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => window.history.back()}
        className="mb-4 sm:mb-6 hover:bg-gray-100"
      >
        <ArrowLeft className="h-4 w-4 mr-2" />
        Back to Home
      </Button>

      {/* Header */}
      <div className="flex items-center justify-center space-x-3 text-center mb-10">
        <Lock className="w-8 h-8 text-indigo-500" />
        <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight">
          Admin Dashboard
        </h1>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 max-w-6xl mx-auto">
        <Card onClick={() => setSelectedSection("users")} className={cardStyle}>
          <Users className="w-10 h-10 text-blue-600" />
          <div>
            <h3 className="text-lg font-semibold text-gray-800">Manage Users</h3>
            <p className="text-sm text-gray-500">Add or assign users to teams</p>
          </div>
        </Card>

        <Card onClick={() => setSelectedSection("cars")} className={cardStyle}>
          <Car className="w-10 h-10 text-green-600" />
          <div>
            <h3 className="text-lg font-semibold text-gray-800">Manage Cars</h3>
            <p className="text-sm text-gray-500">Add cars and assign availability</p>
          </div>
        </Card>

        <Card onClick={() => setSelectedSection("templates")} className={cardStyle}>
          <ListTodo className="w-10 h-10 text-purple-600" />
          <div>
            <h3 className="text-lg font-semibold text-gray-800">Manage Tasks</h3>
            <p className="text-sm text-gray-500">Define task & subtask structures</p>
          </div>
        </Card>
        
        <Card onClick={() => setSelectedSection("customers")} className={cardStyle}>
          <User className="w-10 h-10 text-teal-600" />
          <div>
            <h3 className="text-lg font-semibold text-gray-800">Manage Customers</h3>
            <p className="text-sm text-gray-500">View and manage all customers</p>
          </div>
        </Card>
      </div>
    </div>
  );
}