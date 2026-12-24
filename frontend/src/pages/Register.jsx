import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate, Link } from "react-router-dom";

import {
  Search,
  UserRound,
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

function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();

    if (loading) return;

    setError("");

    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      setError("Please fill in all fields.");
      return;
    }

    if (!/\S+@\S+\.\S+/.test(email.trim())) {
      setError("Please enter a valid email.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    let registered = false;

    try {
      setLoading(true);

      const response = await backendApi.post("/users/register", {
        name: name.trim(),
        email: email.trim(),
        password,
      });

      if (response.data?.success === false) {
        throw new Error(response.data.message || "Registration failed.");
      }

      registered = true;

      const loginResponse = await backendApi.post("/users/login", {
        email: email.trim(),
        password,
      });

      const { user, token } = loginResponse.data;

      if (loginResponse.data.success === false || !user || !token) {
        throw new Error("Unable to sign in automatically.");
      }

      login(user, token);

      navigate("/", { replace: true });

    } catch (err) {
      setError(
        registered
          ? "Account created successfully. Please sign in."
          : err.response?.data?.message ||
            err.message ||
            "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white py-3 pl-12 pr-4 text-sm text-black outline-none focus:border-[#071B49] focus:ring-2 focus:ring-[#071B49]/10 disabled:opacity-50";

  const labelClass =
    "mb-2 block text-sm font-semibold text-[#071B49]";

  const iconClass =
    "pointer-events-none absolute left-4 top-3.5 text-slate-400";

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
            Create your account to discover, organize
            and manage your business leads.
          </p>

          <div className="mt-10 space-y-5">

            {[
              [Building2, "Discover business leads"],
              [Database, "Organize your saved contacts"],
              [FileSpreadsheet, "Export leads to CSV and Excel"],
            ].map(([Icon, label]) => (
              <div key={label} className="flex items-center gap-4">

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

      {/* Registration Panel */}
      <section className="flex min-w-0 items-center justify-center px-6 py-10 sm:px-12">

        <div className="w-full max-w-md">

          <Link
            to="/login"
            className="mb-7 inline-flex items-center gap-2 text-sm font-medium text-[#071B49] hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </Link>

          {/* Mobile Branding */}
          <div className="mb-7 flex items-center gap-3 lg:hidden">

            <div className="rounded-xl bg-[#071B49] p-3 text-white">
              <Search size={23} />
            </div>

            <span className="text-xl font-bold text-[#071B49]">
              Lead Finder
            </span>

          </div>

          <h2 className="text-3xl font-semibold tracking-tight text-[#071B49]">
            Create your account
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Get started with your business lead workspace.
          </p>

          <form
            onSubmit={handleRegister}
            className="mt-7 space-y-4"
          >

            {/* Name */}
            <div>

              <label htmlFor="register-name" className={labelClass}>
                Full Name
              </label>

              <div className="relative">

                <UserRound size={19} className={iconClass} />

                <input
                  id="register-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  disabled={loading}
                  className={inputClass}
                />

              </div>

            </div>

            {/* Email */}
            <div>

              <label htmlFor="register-email" className={labelClass}>
                Email Address
              </label>

              <div className="relative">

                <Mail size={19} className={iconClass} />

                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                  className={inputClass}
                />

              </div>

            </div>

            {/* Password */}
            <div>

              <label htmlFor="register-password" className={labelClass}>
                Password
              </label>

              <div className="relative">

                <LockKeyhole size={19} className={iconClass} />

                <input
                  id="register-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  disabled={loading}
                  className={`${inputClass} pr-12`}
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

            {/* Confirm Password */}
            <div>

              <label htmlFor="confirm-password" className={labelClass}>
                Confirm Password
              </label>

              <div className="relative">

                <LockKeyhole size={19} className={iconClass} />

                <input
                  id="confirm-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={loading}
                  className={inputClass}
                />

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

            {/* Register Button */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#071B49] py-3.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Creating Account..." : "Create Account"}

              {!loading && <ArrowRight size={18} />}
            </button>

          </form>

          <p className="mt-6 text-center text-sm text-slate-600">

            Already have an account?{" "}

            <Link
              to="/login"
              className="font-semibold text-[#071B49] hover:underline"
            >
              Sign In
            </Link>

          </p>

        </div>

      </section>

    </main>
  );
}

export default Register;