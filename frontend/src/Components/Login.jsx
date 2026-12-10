
import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";
import backendApi from "../api/backendApi";

function Login() {
  const { login, user } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  if (user) return null;

  const handleLogin = async (e) => {
    e.preventDefault();

    try {
      setLoading(true);
      setError("");

      const response = await backendApi.post("/users/login", {
        email,
        password,
      });

      const { token, user: loggedInUser } = response.data;

      login(loggedInUser, token);

      if (loggedInUser.role === "admin") {
        navigate("/admin", { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Login failed. Please check your backend connection."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full bg-white rounded-2xl shadow-xl border border-gray-200 p-8">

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

      <form onSubmit={handleLogin}>

        <label className="block text-sm font-semibold text-gray-800 mb-2">
          Email Address
        </label>

        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full border border-gray-300 bg-white text-gray-900 px-4 py-3 rounded-lg outline-none focus:border-[#071B49] focus:ring-2 focus:ring-blue-100 mb-5"
        />

        <label className="block text-sm font-semibold text-gray-800 mb-2">
          Password
        </label>

        <div className="relative">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full border border-gray-300 bg-white text-gray-900 px-4 py-3 rounded-lg outline-none focus:border-[#071B49] focus:ring-2 focus:ring-blue-100"
          />

          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-3 text-sm font-semibold text-[#071B49]"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-6 bg-[#071B49] text-white px-4 py-3 rounded-lg font-semibold hover:bg-[#123B7A] transition disabled:opacity-60"
        >
          {loading ? "Logging in..." : "Login"}
        </button>

      </form>

      <p className="text-center text-sm text-gray-600 mt-6">
        Don't have an account?{" "}
        <Link
          to="/register"
          className="font-bold text-[#071B49] hover:underline"
        >
          Create Account
        </Link>
      </p>

      <p className="text-center text-xs text-gray-500 mt-6">
        © 2026 Lead Finder. All rights reserved.
      </p>

    </div>
  );
}

export default Login;
