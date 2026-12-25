import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';
import { AuthProvider } from './context/AuthContext';
import { LearnerProvider } from './context/LearnerContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { GapAnalysisPage } from './pages/GapAnalysisPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { RoadmapPage } from './pages/RoadmapPage';
import { ReportPage } from './pages/ReportPage';
import { TrainerWorkspacePage } from './pages/TrainerWorkspacePage';
import { AdminWorkspacePage } from './pages/AdminWorkspacePage';
import type { UserRole } from './types';

function PortalLayout({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: UserRole[];
}) {
  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <div className="flex min-h-screen flex-col bg-slate-50">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-xs text-slate-500 sm:px-6">
            <span>Smart Learning Management &amp; Skill Recommendation Platform</span>
            <span>Enterprise v2</span>
          </div>
        </footer>
      </div>
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <AuthProvider>
      <LearnerProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/admin"
              element={
                <PortalLayout allowedRoles={['admin']}>
                  <AdminWorkspacePage />
                </PortalLayout>
              }
            />
            <Route
              path="/trainer"
              element={
                <PortalLayout allowedRoles={['trainer']}>
                  <TrainerWorkspacePage />
                </PortalLayout>
              }
            />
            <Route
              path="/"
              element={
                <PortalLayout allowedRoles={['learner']}>
                  <ProfilePage />
                </PortalLayout>
              }
            />
            <Route
              path="/gaps"
              element={
                <PortalLayout allowedRoles={['learner']}>
                  <GapAnalysisPage />
                </PortalLayout>
              }
            />
            <Route
              path="/recommendations"
              element={
                <PortalLayout allowedRoles={['learner']}>
                  <RecommendationsPage />
                </PortalLayout>
              }
            />
            <Route
              path="/roadmap"
              element={
                <PortalLayout allowedRoles={['learner']}>
                  <RoadmapPage />
                </PortalLayout>
              }
            />
            <Route
              path="/report"
              element={
                <PortalLayout allowedRoles={['learner']}>
                  <ReportPage />
                </PortalLayout>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </LearnerProvider>
    </AuthProvider>
  );
}

export default App;
