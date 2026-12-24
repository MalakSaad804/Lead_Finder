import { useState } from "react";
import { useAuth } from "../context/AuthContext";

import {
  useNavigate,
  useLocation,
  Link,
  Navigate,
} from "react-router-dom";

import {
  Search,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Building2,
  Database,
  FileSpreadsheet,
} from "lucide-react";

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

  const getRedirectPath = (loggedInUser) => {
    const requestedPath = location.state?.from;

    const allowedPaths = [
      "/",
      "/search",
      "/leads",
      "/history",
    ];

    if (allowedPaths.includes(requestedPath)) {
      return requestedPath;
    }

    return loggedInUser.role === "admin" ? "/admin" : "/";
  };

  if (isAuthenticated) {
    return <Navigate to={getRedirectPath(user)} replace />;
  }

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

      const response = await backendApi.post("/users/login", {
        email: email.trim(),
        password,
      });

      const { token, user: loggedInUser } = response.data;

      if (
        response.data.success === false ||
        !token ||
        !loggedInUser
      ) {
        throw new Error(
          response.data.message || "Invalid login response."
        );
      }

      login(loggedInUser, token);

      navigate(getRedirectPath(loggedInUser), {
        replace: true,
      });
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
    <main className="grid min-h-screen bg-white lg:grid-cols-2">

      {/* Branding Panel */}
      <section className="hidden flex-col justify-between bg-[#071B49] p-12 text-white lg:flex xl:p-16">

        <div className="flex items-center gap-3">

          <div className="rounded-xl bg-white/10 p-3">
            <Search size={26} />
          </div>

          <span className="text-2xl font-bold">
            Lead Finder
          </span>

        </div>

        <div className="max-w-lg">

          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-white xl:text-5xl">
            Discover businesses.
            <br />
            Manage opportunities.
          </h1>

          <p className="mt-5 text-base leading-relaxed text-white/75">
            Discover, organize and manage your business
            leads from one workspace.
          </p>

          <div className="mt-10 space-y-5">

            {[
              [Building2, "Discover business leads"],
              [Database, "Organize your saved contacts"],
              [FileSpreadsheet, "Export leads to CSV and Excel"],
            ].map(([Icon, label]) => (
              <div
                key={label}
                className="flex items-center gap-4"
              >
                <div className="rounded-xl bg-white/10 p-3">
                  <Icon size={21} />
                </div>

                <span className="text-sm font-medium text-white">
                  {label}
                </span>
              </div>
            ))}

          </div>

        </div>

        <p className="text-sm text-white/60">
          © 2026 Lead Finder
        </p>

      </section>

      {/* Login Panel */}
      <section className="flex min-w-0 items-center justify-center px-6 py-10 sm:px-12">

        <div className="w-full max-w-md">

          {/* Back Link */}
          <Link
            to="/"
            className="mb-10 inline-flex items-center gap-2 text-sm font-medium text-[#071B49] hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>

          {/* Mobile Branding */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">

            <div className="rounded-xl bg-[#071B49] p-3 text-white">
              <Search size={23} />
            </div>

            <span className="text-xl font-bold text-[#071B49]">
              Lead Finder
            </span>

          </div>

          <h2 className="text-3xl font-semibold tracking-tight text-[#071B49]">
            Welcome back
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Sign in to your Lead Finder account.
          </p>

          <form
            onSubmit={handleLogin}
            className="mt-8 space-y-5"
          >

            {/* Email */}
            <div>

              <label
                htmlFor="login-email"
                className="mb-2 block text-sm font-semibold text-[#071B49]"
              >
                Email Address
              </label>

              <div className="relative">

                <Mail
                  size={19}
                  className="pointer-events-none absolute left-4 top-3.5 text-slate-400"
                />

                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-12 pr-4 text-sm text-black outline-none focus:border-[#071B49] focus:ring-2 focus:ring-[#071B49]/10 disabled:opacity-50"
                />

              </div>

            </div>

            {/* Password */}
            <div>

              <label
                htmlFor="login-password"
                className="mb-2 block text-sm font-semibold text-[#071B49]"
              >
                Password
              </label>

              <div className="relative">

                <LockKeyhole
                  size={19}
                  className="pointer-events-none absolute left-4 top-3.5 text-slate-400"
                />

                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-12 pr-12 text-sm text-black outline-none focus:border-[#071B49] focus:ring-2 focus:ring-[#071B49]/10 disabled:opacity-50"
                />

                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-4 top-3.5 text-slate-500 hover:text-[#071B49]"
                >
                  {showPassword
                    ? <EyeOff size={19} />
                    : <Eye size={19} />}
                </button>

              </div>

            </div>

            {/* Error */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#071B49] py-3.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
              {!loading && <ArrowRight size={18} />}
            </button>

          </form>

          <p className="mt-8 text-center text-sm text-slate-600">

            Don't have an account?{" "}

            <Link
              to="/register"
              className="font-semibold text-[#071B49] hover:underline"
            >
              Create Account
            </Link>

          </p>

        </div>

      </section>

    </main>
  );
}

export default Login;