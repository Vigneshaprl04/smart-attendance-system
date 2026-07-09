import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

import Login from "./pages/Login";
import AdminSetup from "./pages/AdminSetup";
import StudentDashboard from "./pages/StudentDashboard";
import FacultyDashboard from "./pages/FacultyDashboard";
import FaceRegister from "./pages/FaceRegister";

import ProtectedRoute from "./components/ProtectedRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* LOGIN */}

        <Route
          path="/"
          element={<Login />}
        />

        {/* FIRST ADMIN SETUP */}

        <Route
          path="/setup-admin"
          element={<AdminSetup />}
        />

        {/* STUDENT DASHBOARD */}

        <Route
          path="/student-dashboard"
          element={
            <ProtectedRoute allowedRole="student">
              <StudentDashboard />
            </ProtectedRoute>
          }
        />

        {/* STUDENT FACE REGISTER */}

        <Route
          path="/register-face"
          element={
            <ProtectedRoute allowedRole="student">
              <FaceRegister />
            </ProtectedRoute>
          }
        />

        {/* FACULTY DASHBOARD */}

        <Route
          path="/faculty-dashboard"
          element={
            <ProtectedRoute allowedRole="faculty">
              <FacultyDashboard />
            </ProtectedRoute>
          }
        />

        {/* UNKNOWN ROUTE */}

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;