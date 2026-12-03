
import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";

function Login() {
  const [name, setName] = useState("");
  const { login, user } = useAuth();

  if (user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">

      {/* Login Card */}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-200 p-8">

        {/* Heading */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#071B49]">
            Lead Finder
          </h1>

          <h2 className="text-xl font-semibold text-gray-900 mt-4">
            Welcome Back!
          </h2>

          <p className="text-sm text-gray-500 mt-2">
            Login to manage your business leads.
          </p>
        </div>

        {/* Login Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();

            if (name.trim()) {
              login(name.trim());
              setName("");
            }
          }}
        >

          <label className="block text-sm font-semibold text-gray-800 mb-2">
            Your Name
          </label>

          <input
            type="text"
            placeholder="Enter your name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full border border-gray-300 bg-white text-gray-900 px-4 py-3 rounded-lg outline-none focus:border-[#071B49] focus:ring-2 focus:ring-blue-100 transition"
          />

          {/* Login Button */}
          <button
            type="submit"
            className="w-full mt-6 bg-[#071B49] text-white px-4 py-3 rounded-lg font-semibold hover:bg-[#123B7A] hover:shadow-lg transition-all duration-300"
          >
            Login
          </button>

        </form>

        {/* Footer */}
        <p className="text-center text-xs text-gray-500 mt-6">
          Smart Business Lead Management System
        </p>

      </div>
    </div>
  );
}

export default Login;
