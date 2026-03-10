import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

export default function ProtectedRoute({ children, requireAdmin = false, unauthorizedPath = "/" }) {
  const { isLoggedIn, isAdmin } = useAuth();

  if (isLoggedIn === null) {
    return <div className="loading-spinner">Loading...</div>; // or your spinner component
  }

  if (!isLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && !isAdmin) {
    return <Navigate to={unauthorizedPath} replace />;
    // or return <div>Unauthorized</div> to show a message instead of redirect
  }

  return children;
}
