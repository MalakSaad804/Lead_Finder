
import React from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";

function Navbar() {
  const { user, login, logout } = useAuth();

  const navigate = useNavigate();

  // Logout Function
  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <nav className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-slate-900 to-blue-900 text-white shadow-lg">

      {/* Logo */}
      <div>
        <h2 className="text-2xl font-bold">
          Lead Finder
        </h2>

        <p className="text-xs text-blue-200">
          Smart Business Lead Management
        </p>
      </div>

      {/* Authentication */}
      <div className="flex items-center gap-4">

        {user ? (
          <>
            {/* User Information */}
            <div className="text-right">
              <p className="font-semibold">
                Welcome, {user.name}
              </p>

              <p className="text-xs text-blue-200">
                {user.email}
              </p>
            </div>

            {/* Logout */}
            <button
              onClick={handleLogout}
              className="bg-red-500 hover:bg-red-600 px-4 py-2 rounded-lg transition-all duration-300 hover:scale-105 shadow-md"
            >
              Logout
            </button>
          </>
        ) : (
          /* Login */
          <button
            onClick={() => navigate("/login")}
            className="bg-blue-500 hover:bg-blue-600 px-5 py-2 rounded-lg transition-all duration-300 hover:scale-105 shadow-md"
          >
            Login
          </button>
        )}

      </div>
    </nav>
  );
}

export default Navbar;
