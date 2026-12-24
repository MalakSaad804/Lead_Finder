import { useEffect, useState } from "react";
import backendApi from "../api/backendApi";
import AdminUsage from "../Components/AdminUsage";
import MarketManagement from "../Components/MarketManagement";
import StatCard from "../Components/StatCard";

import {
  ShieldCheck,
  RefreshCw,
  UserCheck,
  UserX,
  Search,
  Users,
} from "lucide-react";

function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingUser, setUpdatingUser] = useState(null);
  const [query, setQuery] = useState("");

  // Fetch Users
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const token = sessionStorage.getItem("leadFinderToken");

      if (!token) {
        throw new Error("Please login again.");
      }

      const response = await backendApi.get("/users/all", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const records = response.data.users || [];

      setUsers(records);
      setTotalUsers(response.data.totalUsers ?? records.length);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load users."
      );
    } finally {
      setLoading(false);
    }
  };

  // Update User Account Status
  const handleUserStatus = async (user) => {
    if (updatingUser || user.role === "admin") return;

    const isActive = user.isActive === false;
    const action = isActive ? "activate" : "deactivate";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} ${user.name}'s account?`
    );

    if (!confirmed) return;

    try {
      setUpdatingUser(user._id);
      setError("");

      const token = sessionStorage.getItem("leadFinderToken");

      if (!token) {
        throw new Error("Please login again.");
      }

      await backendApi.patch(
        `/users/${user._id}/status`,
        { isActive },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      await fetchUsers();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to update user status."
      );
    } finally {
      setUpdatingUser(null);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  // Statistics
  const adminCount = users.filter(
    (user) => user.role === "admin"
  ).length;

  const normalUserCount = users.filter(
    (user) => user.role === "user"
  ).length;

  const activeUserCount = users.filter(
    (user) => user.isActive !== false
  ).length;

  // Search Registered Users
  const filteredUsers = users.filter((user) => {
    const search = query.trim().toLowerCase();

    return [user.name, user.email, user.role].some(
      (value) => String(value || "").toLowerCase().includes(search)
    );
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">

      {/* Header */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl bg-[#071B49] p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">

        <div>

          <div className="mb-3 flex items-center gap-2 text-sm text-white/80">
            <ShieldCheck size={18} />
            Administrator
          </div>

          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Admin Dashboard
          </h1>

          <p className="mt-2 text-sm text-white/80">
            Manage users, system usage and market settings.
          </p>

        </div>

        <button
          type="button"
          onClick={fetchUsers}
          disabled={loading || Boolean(updatingUser)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#071B49] hover:bg-slate-100 disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={loading ? "animate-spin" : ""}
          />

          Refresh
        </button>

      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Registered Users"
          value={loading || error ? "-" : totalUsers}
        />

        <StatCard
          title="Admin Accounts"
          value={loading || error ? "-" : adminCount}
        />

        <StatCard
          title="Normal Users"
          value={loading || error ? "-" : normalUserCount}
        />

        <StatCard
          title="Active Accounts"
          value={loading || error ? "-" : activeUserCount}
        />

      </div>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* Users Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-6 sm:flex-row sm:items-center">

          <div>

            <h2 className="text-xl font-semibold text-[#071B49]">
              User Management
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredUsers.length} of {users.length} users shown
            </p>

          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-72">

            <Search
              size={18}
              className="pointer-events-none absolute left-3 top-3 text-slate-400"
            />

            <input
              type="search"
              aria-label="Search registered users"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search users..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#071B49] focus:ring-2 focus:ring-[#071B49]/10"
            />

          </div>

        </div>

        {loading ? (

          <div className="p-12 text-center text-sm text-slate-500">
            Loading registered users...
          </div>

        ) : filteredUsers.length === 0 ? (

          <div className="p-12 text-center">

            <Users
              size={40}
              className="mx-auto mb-4 text-[#071B49]"
            />

            <h3 className="text-lg font-semibold text-[#071B49]">
              {error && users.length === 0
                ? "Unable to load users"
                : query
                ? "No matching users"
                : "No registered users"}
            </h3>

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full min-w-[850px] text-left text-sm">

              <thead className="border-b border-slate-200 bg-slate-50 text-[#071B49]">

                <tr>
                  <th className="px-5 py-4 font-semibold">Name</th>
                  <th className="px-5 py-4 font-semibold">Email</th>
                  <th className="px-5 py-4 font-semibold">Role</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold">Registered Date</th>
                  <th className="px-5 py-4 font-semibold">Action</th>
                </tr>

              </thead>

              <tbody className="divide-y divide-slate-100">

                {filteredUsers.map((user) => {
                  const active = user.isActive !== false;

                  return (
                    <tr
                      key={user._id}
                      className="transition hover:bg-slate-50"
                    >

                      {/* User Name */}
                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#071B49]/5 font-semibold text-[#071B49]">
                            {(user.name || "U").charAt(0).toUpperCase()}
                          </div>

                          <span className="font-semibold text-[#071B49]">
                            {user.name}
                          </span>

                        </div>

                      </td>

                      {/* Email */}
                      <td className="px-5 py-4 text-slate-600">
                        {user.email}
                      </td>

                      {/* Role */}
                      <td className="px-5 py-4">

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            user.role === "admin"
                              ? "bg-[#071B49] text-white"
                              : "bg-slate-100 text-[#071B49]"
                          }`}
                        >
                          {user.role?.toUpperCase()}
                        </span>

                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">

                        <span
                          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
                            active
                              ? "bg-green-50 text-green-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >

                          <span
                            className={`h-2 w-2 rounded-full ${
                              active ? "bg-green-500" : "bg-red-500"
                            }`}
                          />

                          {active ? "Active" : "Inactive"}

                        </span>

                      </td>

                      {/* Date */}
                      <td className="whitespace-nowrap px-5 py-4 text-slate-600">

                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString(
                              "en-GB",
                              {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              }
                            )
                          : "N/A"}

                      </td>

                      {/* Account Action */}
                      <td className="px-5 py-4">

                        {user.role === "admin" ? (

                          <span className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
                            <ShieldCheck size={16} />
                            Protected
                          </span>

                        ) : (

                          <button
                            type="button"
                            onClick={() => handleUserStatus(user)}
                            disabled={Boolean(updatingUser) || loading}
                            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                              active
                                ? "border-red-200 text-red-700 hover:bg-red-50"
                                : "border-green-200 text-green-700 hover:bg-green-50"
                            }`}
                          >

                            {active
                              ? <UserX size={16} />
                              : <UserCheck size={16} />}

                            {updatingUser === user._id
                              ? "Updating..."
                              : active
                              ? "Deactivate"
                              : "Activate"}

                          </button>

                        )}

                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>

        )}

      </section>

      {/* System Usage */}
      <AdminUsage />

      {/* Market Management */}
      <MarketManagement />

    </div>
  );
}

export default AdminDashboard;