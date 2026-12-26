import {
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import MainLayout from "./layouts/MainLayout";

import Dashboard from "./pages/Dashboard";
import WorkspaceTools from "./pages/WorkspaceTools";
import Leads from "./pages/Leads";
import History from "./pages/History";
import AdminDashboard from "./pages/AdminDashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";

import ProtectedRoute from "./Components/ProtectedRoute";

import { AuthProvider } from "./context/AuthContext";

function App() {
  return (
    <AuthProvider>
      <Routes>

        {/* Public Dashboard */}
        <Route path="/" element={<MainLayout />}>

          <Route index element={<Dashboard />} />

          {/* Protected User Routes */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={["admin", "user"]}
              />
            }
          >
            <Route
              path="search"
              element={<Navigate to="/" replace />}
            />

            <Route path="scoring" element={<WorkspaceTools key="scoring" mode="scoring"/>}/>
            <Route path="follow-ups" element={<WorkspaceTools key="followups" mode="followups"/>}/>
            <Route path="analytics" element={<WorkspaceTools key="analytics" mode="analytics"/>}/>
            <Route path="settings" element={<WorkspaceTools key="settings" mode="settings"/>}/>

            <Route
              path="leads"
              element={<Leads />}
            />

            <Route
              path="history"
              element={<History />}
            />
          </Route>

          {/* Protected Admin Route */}
          <Route
            element={
              <ProtectedRoute
                allowedRoles={["admin"]}
              />
            }
          >
            <Route
              path="admin"
              element={<AdminDashboard />}
            />
          </Route>

        </Route>

        {/* Login Page */}
        <Route
          path="/login"
          element={<Login />}
        />

        {/* Register Page */}
        <Route
          path="/register"
          element={<Register />}
        />

        {/* Unknown Routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </AuthProvider>
  );
}

export default App;
