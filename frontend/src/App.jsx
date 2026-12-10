
import { Routes, Route, Navigate } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import Dashboard from "./pages/Dashboard";
import Search from "./pages/Search";
import Leads from "./pages/Leads";
import History from "./pages/History";
import AdminDashboard from "./pages/AdminDashboard";
import Register from "./pages/Register";

import ProtectedRoute from "./Components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";

function App() {
  return (
    <AuthProvider>
      <Routes>
        {/* Login URL - Dashboard background with Login popup */}
        <Route
          path="/login"
          element={<MainLayout />}
        >
          <Route index element={<Dashboard />} />
        </Route>

        {/* Main Website */}
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Dashboard />} />

          <Route element={<ProtectedRoute allowedRoles={["admin", "user"]} />}>
            <Route path="search" element={<Search />} />
            <Route path="leads" element={<Leads />} />
            <Route path="history" element={<History />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route path="admin" element={<AdminDashboard />} />
          </Route>
        </Route>

        {/* Register */}
        <Route path="/register" element={<Register />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
