
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  NavLink,
  useNavigate,
} from "react-router-dom";

import Dashboard from "./pages/Dashboard";
import GeneratePaper from "./pages/GeneratePaper";
import QuestionPaperHistory from "./pages/QuestionPaperHistory";
import QuestionPaperDetails from "./pages/QuestionPaperDetails";
import Login from "./pages/Login";
import Register from "./pages/Register";

import {
  isAuthenticated,
  getCurrentUser,
  logoutUser,
} from "./services/api";

import "./App.css";


// Protect application pages
function ProtectedRoute({ children }) {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }

  return children;
}


// Redirect authenticated users away from login/register
function PublicRoute({ children }) {
  if (isAuthenticated()) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}


// Navigation bar
function AppLayout({ children }) {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const handleLogout = () => {
    logoutUser();
    navigate("/login", { replace: true });
  };

  return (
    <div className="app-layout">
      <nav className="app-navbar">
        <div className="nav-brand">
          AI Question Paper Generator
        </div>

        <div className="nav-links">
          <NavLink to="/dashboard">
            Dashboard
          </NavLink>

          <NavLink to="/generate-paper">
            Generate Paper
          </NavLink>

          <NavLink to="/question-paper-history">
            Paper History
          </NavLink>
        </div>

        <div className="nav-user">
          <span>
            Welcome, {user?.full_name || "User"}
          </span>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </nav>

      {children}
    </div>
  );
}


function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Public pages */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />

        {/* Protected application pages */}
        <Route
          path="/"
          element={
            <Navigate to="/dashboard" replace />
          }
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <AppLayout>
                <Dashboard />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/generate-paper"
          element={
            <ProtectedRoute>
              <AppLayout>
                <GeneratePaper />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/question-paper-history"
          element={
            <ProtectedRoute>
              <AppLayout>
                <QuestionPaperHistory />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/question-paper-history/:paper_id"
          element={
            <ProtectedRoute>
              <AppLayout>
                <QuestionPaperDetails />
              </AppLayout>
            </ProtectedRoute>
          }
        />

        {/* Unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
