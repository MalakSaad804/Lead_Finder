
import { NavLink } from "react-router-dom";

function Sidebar() {
  const menuItems = [
    { name: "Dashboard", path: "/", icon: "🏠" },
    { name: "Search Leads", path: "/search", icon: "🔍" },
    { name: "My Leads", path: "/leads", icon: "📋" },
    { name: "Export History", path: "/history", icon: "📥" },
  ];

  return (
    <aside className="min-h-screen w-64 border-r border-slate-200 bg-white p-5 shadow-sm">
      
      {/* Sidebar Header */}
      <div className="mb-8 border-b border-slate-100 pb-5">
        <h2 className="text-xl font-bold text-blue-700">
          Lead Finder
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Manage your business leads
        </p>
      </div>

      {/* Menu */}
      <nav>
        <p className="mb-4 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">
          Main Menu
        </p>

        <ul className="space-y-2">
          {menuItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                end={item.path === "/"}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition-all duration-300 hover:translate-x-1 ${
                    isActive
                      ? "bg-blue-600 text-white shadow-md"
                      : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                  }`
                }
              >
                <span className="text-lg">{item.icon}</span>
                <span>{item.name}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      {/* Bottom Information */}
      <div className="mt-12 rounded-xl bg-blue-50 p-4">
        <h3 className="text-sm font-bold text-blue-800">
          Lead Finder Pro
        </h3>
        <p className="mt-2 text-xs leading-5 text-slate-600">
          Find smarter. Connect faster. Grow your business.
        </p>
      </div>

    </aside>
  );
}

export default Sidebar;
