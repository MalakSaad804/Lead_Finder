
import React from "react";
import { NavLink } from "react-router-dom";

import {
  LayoutDashboard,
  Search,
  Users,
  History,
} from "lucide-react";

function Sidebar() {
  const menuItems = [
    {
      name: "Dashboard",
      path: "/",
      icon: LayoutDashboard,
    },
    {
      name: "Search Leads",
      path: "/search",
      icon: Search,
    },
    {
      name: "My Leads",
      path: "/leads",
      icon: Users,
    },
    {
      name: "Export History",
      path: "/history",
      icon: History,
    },
  ];

  return (
    <aside className="w-64 bg-[#071B49] min-h-full p-5 hidden md:block">

      {/* Menu Heading */}
      <h2 className="text-xs font-bold uppercase tracking-wider text-blue-300 mb-5">
        Main Menu
      </h2>

      {/* Navigation Links */}
      <nav className="space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === "/"}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-3 rounded-lg font-semibold transition-all duration-300 ${
                  isActive
                    ? "bg-blue-600 text-white shadow-lg"
                    : "text-white hover:bg-blue-900"
                }`
              }
            >
              <Icon size={21} strokeWidth={2} />
              <span>{item.name}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Information Card */}
      <div className="mt-10 p-4 bg-[#0B2861] border border-blue-800 rounded-xl shadow-md">

        <h3 className="font-bold text-white text-lg">
          Lead Finder
        </h3>

        <p className="text-sm text-blue-200 mt-2 leading-relaxed">
          Smart Business Lead Management System
        </p>

        <div className="mt-4 h-1 w-12 bg-blue-400 rounded-full"></div>

      </div>

    </aside>
  );
}

export default Sidebar;
