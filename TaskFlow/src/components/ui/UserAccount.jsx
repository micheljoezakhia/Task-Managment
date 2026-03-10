import React from "react";
import { useAuth } from "@/hooks/useAuth"; // Make sure the import path matches your AuthContext file
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/shadcn_components/dropdown-menu";
import { User, LogOut } from "lucide-react";

export default function UserAccount() {
  const { username, logout } = useAuth();  // get logout from context
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();      // update context + clear sessionStorage
    navigate("/login");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center space-x-2 cursor-pointer px-3 py-2 rounded hover:bg-gray-100">
        <User className="w-5 h-5 text-gray-600" />
        <span className="font-medium text-gray-700">{username || "User"}</span>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem
          onClick={handleLogout}
          className="flex items-center space-x-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Logout</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
