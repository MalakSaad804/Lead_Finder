
import React from "react";
import { Outlet } from "react-router-dom";
import Navbar from "../Components/Navbar";
import Sidebar from "../Components/Sidebar";
import { useAuth } from "../context/AuthContext";
import Login from "../pages/Login";

function MainLayout() {
  const { user } = useAuth();

  const token = sessionStorage.getItem("leadFinderToken");

  const isAuthenticated = Boolean(user && token);

  return (
    <div className="relative min-h-screen bg-slate-50 text-gray-900">

      {/* Navbar */}
      <Navbar />

      {/* Sidebar and Dashboard */}
      <div className="flex min-h-[calc(100vh-80px)]">
        <Sidebar />

        <main
          className={`flex-1 p-6 md:p-8 overflow-x-hidden ${
            !isAuthenticated
              ? "pointer-events-none select-none"
              : ""
          }`}
        >
          <Outlet />
        </main>
      </div>

      {/* Login Popup Overlay */}
      {!isAuthenticated && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4">

          <div className="w-full max-w-md">
            <Login />
          </div>

        </div>
      )}

    </div>
  );
}

export default MainLayout;
