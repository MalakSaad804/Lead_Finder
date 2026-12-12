
import React from "react";
import { Outlet } from "react-router-dom";

import Navbar from "../Components/Navbar";
import Sidebar from "../Components/Sidebar";

function MainLayout() {
  return (
    <div className="relative min-h-screen bg-slate-50 text-gray-900">

      {/* Navbar */}
      <Navbar />

      {/* Sidebar and Main Content */}
      <div className="flex min-h-[calc(100vh-80px)]">

        {/* Sidebar */}
        <Sidebar />

        {/* Main Content */}
        <main className="flex-1 p-6 md:p-8 overflow-x-hidden">
          <Outlet />
        </main>

      </div>

    </div>
  );
}

export default MainLayout;
