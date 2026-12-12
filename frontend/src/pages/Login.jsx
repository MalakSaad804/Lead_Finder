
import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";

import {
  useNavigate,
  useLocation,
  Link,
  Navigate,
} from "react-router-dom";

import backendApi from "../api/backendApi";

function Login() {
  const { login, user } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const token = sessionStorage.getItem("leadFinderToken");

  const isAuthenticated = Boolean(user && token);

  // Determine Redirect Page After Login
  const getRedirectPath = (loggedInUser) => {
    const requestedPath = location.state?.from;

    const allowedPaths = [
      "/",
      "/search",
      "/leads",
      "/history",
    ];

    // Admin Dashboard Access
    if (loggedInUser.role === "admin") {
      if (allowedPaths.includes(requestedPath)) {
        return requestedPath;
      }

      return "/admin";
    }

    // Normal User Access
    if (allowedPaths.includes(requestedPath)) {
      return requestedPath;
    }

    return "/";
  };

  // Prevent Logged-in Users From Opening Login Page
  if (isAuthenticated) {
    return (
      <Navigate
        to={getRedirectPath(user)}
        replace
      />
    );
  }

  // Handle Login
  const handleLogin = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!email.trim() || !password) {
      setError("Email and password are required.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await backendApi.post(
        "/users/login",
        {
          email: email.trim(),
          password,
        }
      );

      const {
        token,
        user: loggedInUser,
      } = response.data;

      // Validate Login Response
      if (
        response.data.success === false ||
        !token ||
        !loggedInUser
      ) {
        throw new Error(
          response.data.message ||
          "Invalid login response."
        );
      }

      // Save Authentication Session
      login(loggedInUser, token);

      // Redirect to Requested Page
      navigate(
        getRedirectPath(loggedInUser),
        { replace: true }
      );

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Login failed. Please try again."
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">

      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-200 p-8">

        {/* Login Heading */}
        <div className="text-center mb-8">

          <h1 className="text-3xl font-bold text-[#071B49]">
            Lead Finder
          </h1>

          <h2 className="text-xl font-semibold text-gray-900 mt-4">
            Welcome Back!
          </h2>

          <p className="text-sm text-gray-500 mt-2">
            Login to your Lead Finder account
          </p>

        </div>

        {/* Login Form */}
        <form onSubmit={handleLogin}>

          {/* Email Address */}
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-gray-800 mb-2"
          >
            Email Address
          </label>

          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) =>
              setEmail(e.target.value)
            }
            required
            disabled={loading}
            className="w-full border border-gray-300 bg-white text-gray-900 px-4 py-3 rounded-lg outline-none focus:border-[#071B49] focus:ring-2 focus:ring-blue-100 mb-5 disabled:opacity-50"
          />

          {/* Password */}
          <label
            htmlFor="login-password"
            className="block text-sm font-semibold text-gray-800 mb-2"
          >
            Password
          </label>

          <div className="relative">

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              required
              disabled={loading}
              className="w-full border border-gray-300 bg-white text-gray-900 px-4 pr-16 py-3 rounded-lg outline-none focus:border-[#071B49] focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
            />

            {/* Show / Hide Password */}
            <button
              type="button"
              onClick={() =>
                setShowPassword((previous) => !previous)
              }
              className="absolute right-4 top-3 text-sm font-semibold text-[#071B49]"
            >
              {showPassword ? "Hide" : "Show"}
            </button>

          </div>

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              {error}
            </div>
          )}

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 px-4 py-3 rounded-lg bg-[#071B49] text-white font-semibold hover:bg-blue-900 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>

        {/* Register Link */}
        <p className="text-center text-sm text-gray-600 mt-6">

          Don't have an account?{" "}

          <Link
            to="/register"
            className="font-bold text-[#071B49] hover:underline"
          >
            Create Account
          </Link>

        </p>

        {/* Back to Dashboard */}
        <div className="mt-5 text-center">

          <Link
            to="/"
            className="text-sm font-semibold text-[#071B49] hover:underline"
          >
            Back to Dashboard
          </Link>

        </div>

        {/* Footer */}
        <p className="text-center text-xs text-gray-500 mt-6">
          © 2026 Lead Finder. All rights reserved.
        </p>

      </div>

    </div>
  );
}

export default Login;
