
import React, { useEffect, useState } from "react";
import backendApi from "../api/backendApi";
import AdminUsage from "../Components/AdminUsage";
import MarketManagement from "../Components/MarketManagement";
import {
  Users,
  ShieldCheck,
  RefreshCw,
  UserCheck,
  UserX,
} from "lucide-react";

function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingUser, setUpdatingUser] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const token = sessionStorage.getItem("leadFinderToken");

      const response = await backendApi.get("/users/all", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setUsers(response.data.users || []);
      setTotalUsers(response.data.totalUsers || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load users. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUserStatus = async (user) => {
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
          "Unable to update user status."
      );
    } finally {
      setUpdatingUser(null);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#071B49]">
            Admin Dashboard
          </h1>

          <p className="text-gray-500 mt-2">
            Welcome Admin! Manage your Lead Finder system.
          </p>
        </div>

        <button
          onClick={fetchUsers}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[#071B49] text-white hover:bg-blue-900 transition disabled:opacity-60"
        >
          <RefreshCw size={18} />
          Refresh
        </button>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">
                Total Registered Users
              </p>

              <h2 className="text-3xl font-bold text-[#071B49] mt-3">
                {loading ? "..." : totalUsers}
              </h2>
            </div>

            <div className="bg-blue-100 p-4 rounded-xl">
              <Users className="text-blue-700" size={28} />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-gray-500 text-sm">
                Admin Accounts
              </p>

              <h2 className="text-3xl font-bold text-purple-700 mt-3">
                {loading
                  ? "..."
                  : users.filter((u) => u.role === "admin").length}
              </h2>
            </div>

            <div className="bg-purple-100 p-4 rounded-xl">
              <ShieldCheck className="text-purple-700" size={28} />
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
          <p className="text-gray-500 text-sm">
            Normal Users
          </p>

          <h2 className="text-3xl font-bold text-green-700 mt-3">
            {loading
              ? "..."
              : users.filter((u) => u.role === "user").length}
          </h2>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-100 text-red-700 p-4 rounded-xl">
          {error}
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-xl font-bold text-[#071B49]">
            Registered Users
          </h2>

          <p className="text-sm text-gray-500 mt-1">
            All users registered in Lead Finder
          </p>
        </div>

        {loading ? (
          <p className="p-8 text-center text-gray-500">
            Loading users...
          </p>
        ) : error ? (
          <p className="p-8 text-center text-gray-500">
            Users could not be loaded.
          </p>
        ) : users.length === 0 ? (
          <p className="p-8 text-center text-gray-500">
            No registered users found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-gray-600 text-sm">
                <tr>
                  <th className="p-4">Name</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Registered Date</th>
                  <th className="p-4">Action</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => {
                  const active = user.isActive !== false;

                  return (
                    <tr
                      key={user._id}
                      className="border-t border-gray-100 hover:bg-slate-50"
                    >
                      <td className="p-4 font-semibold text-gray-800">
                        {user.name}
                      </td>

                      <td className="p-4 text-gray-600">
                        {user.email}
                      </td>

                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            user.role === "admin"
                              ? "bg-purple-100 text-purple-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {user.role?.toUpperCase()}
                        </span>
                      </td>

                      <td className="p-4">
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-bold ${
                            active
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {active ? "ACTIVE" : "INACTIVE"}
                        </span>
                      </td>

                      <td className="p-4 text-gray-600">
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString()
                          : "N/A"}
                      </td>

                      <td className="p-4">
                        {user.role === "admin" ? (
                          <span className="text-gray-400 text-sm">
                            Protected
                          </span>
                        ) : (
                          <button
                            onClick={() => handleUserStatus(user)}
                            disabled={updatingUser === user._id}
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold text-white transition disabled:opacity-50 ${
                              active
                                ? "bg-red-600 hover:bg-red-700"
                                : "bg-green-600 hover:bg-green-700"
                            }`}
                          >
                            {active ? (
                              <UserX size={16} />
                            ) : (
                              <UserCheck size={16} />
                            )}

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
      </div>
      {/* Market Management */}
      <AdminUsage />
      <MarketManagement />

    </div>
  );
}

export default AdminDashboard;

