import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Layout from "./components/Layout";
import ProtectedRoute from "./components/ProtectedRoute";

import LandingPage from "./pages/LandingPage";
import RegisterPage from "./pages/RegisterPage";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import ProfilePage from "./pages/ProfilePage";
import PredictorPage from "./pages/PredictorPage";
import ResultsPage from "./pages/ResultsPage";
import SopAnalyzerPage from "./pages/SopAnalyzerPage";
import ExamCheckerPage from "./pages/ExamCheckerPage";
import HistoryPage from "./pages/HistoryPage";
import ReportsPage from "./pages/ReportsPage";
import AdminPage from "./pages/AdminPage";
import ModelComparisonPage from "./pages/ModelComparisonPage";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/exams" element={<ExamCheckerPage />} />
            <Route path="/models" element={<ModelComparisonPage />} />

            <Route
              path="/dashboard"
              element={<ProtectedRoute><DashboardPage /></ProtectedRoute>}
            />
            <Route
              path="/profile"
              element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}
            />
            <Route
              path="/predictor"
              element={<ProtectedRoute><PredictorPage /></ProtectedRoute>}
            />
            <Route
              path="/results/:id"
              element={<ProtectedRoute><ResultsPage /></ProtectedRoute>}
            />
            <Route
              path="/sop"
              element={<ProtectedRoute><SopAnalyzerPage /></ProtectedRoute>}
            />
            <Route
              path="/history"
              element={<ProtectedRoute><HistoryPage /></ProtectedRoute>}
            />
            <Route
              path="/reports"
              element={<ProtectedRoute><ReportsPage /></ProtectedRoute>}
            />
            <Route
              path="/admin"
              element={<ProtectedRoute adminOnly><AdminPage /></ProtectedRoute>}
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AuthProvider>
  );
}
