
import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function GuestRoute({ children }) {
  const { user } = useAuth();

  const token = sessionStorage.getItem("leadFinderToken");

  // Already logged-in users cannot access Login/Register
  if (user && token) {
    if (user.role === "admin") {
      return <Navigate to="/admin" replace />;
    }

    return <Navigate to="/" replace />;
  }

  return children;
}

export default GuestRoute;
