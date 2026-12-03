
import { Routes, Route } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import Dashboard from "./pages/Dashboard";
import Search from "./pages/Search";
import Leads from "./pages/Leads";
import History from "./pages/History";
import AdminDashboard from "./pages/AdminDashboard";

import Login from "./pages/Login";
import Register from "./pages/Register";

import ProtectedRoute from "./Components/ProtectedRoute";
import GuestRoute from "./Components/GuestRoute";

import { AuthProvider } from "./context/AuthContext";

function App() {
  return (
    <AuthProvider>
      <Routes>

        {/* Guest Routes */}
        <Route
          path="/login"
          element={
            <GuestRoute>
              <Login />
            </GuestRoute>
          }
        />

        <Route
          path="/register"
          element={
            <GuestRoute>
              <Register />
            </GuestRoute>
          }
        />

        {/* Common Protected Routes */}
        <Route
          element={
            <ProtectedRoute allowedRoles={["admin", "user"]} />
          }
        >
          <Route path="/" element={<MainLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="search" element={<Search />} />
            <Route path="leads" element={<Leads />} />
            <Route path="history" element={<History />} />
          </Route>
        </Route>

        {/* Admin Only Route */}
        <Route
          element={
            <ProtectedRoute allowedRoles={["admin"]} />
          }
        >
          <Route
            path="/admin"
            element={<AdminDashboard />}
          />
        </Route>

      </Routes>
    </AuthProvider>
  );
}

export default App;
