import { Navigate, Route, Routes } from "react-router";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import MainLayout from "./components/MainLayout.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import SignupPage from "./pages/SignupPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import SubmitScanPage from "./pages/SubmitScanPage.jsx";
import ScanDetailPage from "./pages/ScanDetailPage.jsx";
import ReportPreviewPage from "./pages/ReportPreviewPage.jsx";
import ScanHistoryPage from "./pages/ScanHistoryPage.jsx";

// Top-level route definitions for public and protected ScamShield pages
const App = () => {
  return (
    <Routes>
      {/* Public authentication routes */}
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Protected application routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/submit" element={<SubmitScanPage />} />
          <Route path="/history" element={<ScanHistoryPage />} />
          <Route path="/scans/:id" element={<ScanDetailPage />} />
          <Route path="/scans/:id/report" element={<ReportPreviewPage />} />
        </Route>
      </Route>

      {/* Redirect root and unknown paths to the dashboard */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

export default App;
