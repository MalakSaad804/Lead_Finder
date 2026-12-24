import React, {
  useState,
  useEffect,
} from "react";

import {
  Outlet,
  useLocation,
} from "react-router-dom";

import Navbar from "../Components/Navbar";
import Sidebar from "../Components/Sidebar";

function MainLayout() {
  const [sidebarOpen, setSidebarOpen] =
    useState(false);

  const location = useLocation();

  // Close sidebar when navigating

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  // Close mobile sidebar with Escape

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSidebarOpen(false);
      }
    };

    window.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, []);

  return (
    <div
      className="
        flex min-h-dvh w-full
        bg-white text-black
      "
    >

      {/* Sidebar */}

      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Application workspace */}

      <div
        className="
          flex min-w-0 flex-1
          flex-col
        "
      >

        <Navbar
          onMenuClick={() =>
            setSidebarOpen(true)
          }
        />

        {/* Main content */}

        <main
          className="
            min-w-0 flex-1 bg-white
            px-4 py-6 sm:px-6
            lg:px-8 lg:py-8
          "
        >

          <div
            className="
              page-enter mx-auto
              w-full max-w-[1600px]
            "
          >
            <Outlet />
          </div>

        </main>

        {/* Application footer */}

        <footer
          className="
            flex flex-wrap items-center
            justify-between gap-2
            border-t border-[#071B49]/10
            px-4 py-4 text-xs
            text-black/45 sm:px-6 lg:px-8
          "
        >
          <span>
            © {new Date().getFullYear()} Lead Finder
          </span>

          <span>
            Smart Business Lead Management
          </span>
        </footer>

      </div>

    </div>
  );
}

export default MainLayout;