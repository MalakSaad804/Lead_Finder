import { useEffect, useRef, useState } from "react";

import {
  Outlet,
  NavLink,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";

import {
  LayoutDashboard,
  Search,
  Users,
  History,
  ChevronDown,
  LogOut,
  ShieldCheck,
  Menu,
  X,
  LogIn,
  ScanSearch,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";

function MainLayout() {
  const { user, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const profileRef = useRef(null);
  const profileButtonRef = useRef(null);

  const token = sessionStorage.getItem("leadFinderToken");
  const isAuthenticated = Boolean(user && token);
  const isAdmin = user?.role === "admin";

  const initials =
    String(user?.name || "User")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "U";

  const menuItems = [
    { name: "Dashboard", path: "/", icon: LayoutDashboard },
    { name: "Search Leads", path: "/search", icon: Search },
    { name: "My Leads", path: "/leads", icon: Users },
    { name: "Export History", path: "/history", icon: History },
    ...(isAuthenticated && isAdmin
      ? [{
          name: "Admin Dashboard",
          path: "/admin",
          icon: ShieldCheck,
        }]
      : []),
  ];

  // Close Menus When Route Changes
  useEffect(() => {
    setProfileOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  // Close Profile Dropdown
  useEffect(() => {
    const handleOutside = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        setMobileOpen(false);

        if (profileOpen) {
          profileButtonRef.current?.focus();
        }
      }
    };

    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [profileOpen]);

  // Protected Navigation
  const handleNavigation = (event, path) => {
    setMobileOpen(false);

    if (!isAuthenticated) {
      event.preventDefault();

      navigate("/login", {
        state: { from: path },
      });
    }
  };

  // Logout
  const handleLogout = () => {
    setProfileOpen(false);

    logout();

    sessionStorage.removeItem("leadFinderToken");
    sessionStorage.removeItem("leadFinderUser");

    localStorage.removeItem("leadFinderToken");
    localStorage.removeItem("leadFinderUser");

    navigate("/", { replace: true });
  };

  // Navigation Links
  const renderNavigation = () =>
    menuItems.map((item) => {
      const Icon = item.icon;

      return (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === "/"}
          onClick={(event) =>
            handleNavigation(event, item.path)
          }
          className={({ isActive }) =>
            `relative flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${
              isActive
                ? "bg-[#071B49]/5 font-semibold text-[#071B49]"
                : "text-slate-600 hover:bg-slate-100 hover:text-[#071B49]"
            }`
          }
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[#071B49]" />
              )}

              <Icon size={20} strokeWidth={1.8} />
              {item.name}
            </>
          )}
        </NavLink>
      );
    });

  return (
    <div className="flex min-h-screen bg-[#f5f7fb] text-slate-900">

      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">

        {/* Brand */}
        <Link
          to="/"
          className="flex items-center gap-3 px-5 py-7"
        >

          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#071B49] text-white">
            <ScanSearch size={24} />
          </div>

          <span className="text-lg font-bold tracking-tight text-[#071B49]">
            Lead Finder
          </span>

        </Link>

        {/* Navigation */}
        <nav
          aria-label="Main navigation"
          className="space-y-1 px-3"
        >
          {renderNavigation()}
        </nav>

      </aside>

      {/* Main Workspace */}
      <div className="min-w-0 flex-1">

        {/* Header */}
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">

          {/* Mobile Brand and Menu */}
          <div className="flex items-center gap-3 lg:hidden">

            <button
              type="button"
              aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg p-2 text-[#071B49] hover:bg-slate-100"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <Link
              to="/"
              className="font-bold text-[#071B49]"
            >
              Lead Finder
            </Link>

          </div>

          <div className="hidden lg:block" />

          {/* Authentication */}
          {isAuthenticated ? (

            <div ref={profileRef} className="relative">

              {/* Profile Button */}
              <button
                ref={profileButtonRef}
                type="button"
                aria-expanded={profileOpen}
                aria-label="Account options"
                onClick={() => setProfileOpen(!profileOpen)}
                className="flex items-center gap-3 rounded-xl border border-transparent p-1.5 pr-3 transition hover:border-slate-200 hover:bg-slate-50"
              >

                {/* Avatar */}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#071B49] text-sm font-semibold text-white">
                  {initials}
                </div>

                {/* User Details */}
                <div className="hidden text-left sm:block">

                  <p className="max-w-40 truncate text-sm font-semibold text-[#071B49]">
                    {user.name}
                  </p>

                  <p className="mt-0.5 text-xs text-slate-500">
                    {isAdmin ? "Administrator" : "Member"}
                  </p>

                </div>

                <ChevronDown
                  size={16}
                  className={`text-slate-500 transition-transform ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />

              </button>

              {/* Profile Dropdown */}
              {profileOpen && (

                <div className="absolute right-0 top-full mt-3 w-72 max-w-[calc(100vw-32px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">

                  <div className="border-b border-slate-100 p-5">

                    <p className="font-semibold text-[#071B49]">
                      {user.name}
                    </p>

                    <p className="mt-1 break-all text-xs text-slate-500">
                      {user.email}
                    </p>

                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-[#071B49]">
                      {isAdmin && <ShieldCheck size={13} />}
                      {isAdmin ? "Administrator" : "Member"}
                    </span>

                  </div>

                  <div className="p-2">

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                      <LogOut size={18} />
                      Sign Out
                    </button>

                  </div>

                </div>
              )}

            </div>

          ) : (

            <div className="flex items-center gap-2">

              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-[#071B49] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <LogIn size={16} />
                Sign In
              </Link>

              <Link
                to="/register"
                className="rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold text-[#071B49]"
              >
                Register
              </Link>

            </div>

          )}

          {/* Mobile Navigation */}
          {mobileOpen && (
            <nav
              aria-label="Mobile navigation"
              className="absolute inset-x-0 top-full space-y-1 border-b border-slate-200 bg-white p-3 shadow-lg lg:hidden"
            >
              {renderNavigation()}
            </nav>
          )}

        </header>

        {/* Page Content */}
        <main className="mx-auto min-w-0 max-w-[1440px] p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>

      </div>

    </div>
  );
}

export default MainLayout;