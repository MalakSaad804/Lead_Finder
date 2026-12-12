
import React from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

import {
  LogOut,
  LogIn,
  ShieldCheck,
  User,
  UserPlus,
} from "lucide-react";

function Navbar() {
  const { user, logout } = useAuth();

  const navigate = useNavigate();

  const token = sessionStorage.getItem(
    "leadFinderToken"
  );

  const isAuthenticated = Boolean(user && token);

  const isAdmin = user?.role === "admin";

  // Handle Logout
  const handleLogout = () => {
    logout();

    // Clear Authentication Session
    sessionStorage.removeItem("leadFinderToken");
    sessionStorage.removeItem("leadFinderUser");

    // Remove Old Authentication Storage
    localStorage.removeItem("leadFinderToken");
    localStorage.removeItem("leadFinderUser");

    // Redirect to Public Dashboard
    navigate("/", { replace: true });
  };

  return (
    <nav className="w-full bg-[#071B49] text-white px-6 py-4 shadow-lg border-b border-blue-900">

      <div className="flex flex-wrap justify-between items-center gap-4">

        {/* Logo */}
        <div>
          <h2 className="text-2xl font-bold tracking-wide">
            Lead Finder
          </h2>

          <p className="text-sm text-blue-200">
            Smart Business Lead Management
          </p>
        </div>

        {/* User Authentication */}
        <div className="flex flex-wrap items-center gap-5">

          {isAuthenticated ? (
            <>

              {/* User Information */}
              <div className="text-right">

                <p className="font-semibold text-white">
                  Welcome, {user.name}
                </p>

                <p className="text-xs text-blue-200">
                  {user.email}
                </p>

              </div>

              {/* Role Badge */}
              <div
                className={`flex items-center gap-2 px-4 py-2 rounded-xl border font-bold text-sm ${
                  isAdmin
                    ? "bg-purple-500/20 text-purple-200 border-purple-400"
                    : "bg-green-500/20 text-green-200 border-green-400"
                }`}
              >
                {isAdmin ? (
                  <ShieldCheck size={18} />
                ) : (
                  <User size={18} />
                )}

                {isAdmin ? "ADMIN" : "USER"}

              </div>

              {/* Logout Button */}
              <button
                type="button"
                onClick={handleLogout}
                className="group flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-600 to-blue-500 border border-blue-400 shadow-md hover:from-red-600 hover:to-red-500 hover:border-red-400 hover:shadow-red-500/30 hover:scale-105 active:scale-95 transition-all duration-300"
              >
                <LogOut
                  size={19}
                  className="group-hover:-translate-x-1 transition-transform duration-300"
                />

                <span>Logout</span>

              </button>

            </>
          ) : (
            <>

              {/* Login Button */}
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="flex items-center gap-2 bg-white text-[#071B49] px-5 py-2.5 rounded-xl font-semibold hover:bg-blue-100 hover:scale-105 transition-all duration-300"
              >
                <LogIn size={19} />

                <span>Login</span>

              </button>

              {/* Register Button */}
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="flex items-center gap-2 border border-white bg-[#071B49] text-white px-5 py-2.5 rounded-xl font-semibold hover:bg-blue-900 hover:scale-105 transition-all duration-300"
              >
                <UserPlus size={19} />

                <span>Register</span>

              </button>

            </>
          )}

        </div>

      </div>

    </nav>
  );
}

export default Navbar;
