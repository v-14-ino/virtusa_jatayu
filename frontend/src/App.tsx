import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LearnerProvider } from './context/LearnerContext';
import { Navbar } from './components/Navbar';
import { ProfilePage } from './pages/ProfilePage';
import { GapAnalysisPage } from './pages/GapAnalysisPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { ReportPage } from './pages/ReportPage';

export function App() {
  return (
    <LearnerProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-slate-50">
          <Navbar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
            <Routes>
              <Route path="/" element={<ProfilePage />} />
              <Route path="/gaps" element={<GapAnalysisPage />} />
              <Route path="/recommendations" element={<RecommendationsPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="border-t border-slate-200 bg-white">
            <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 text-xs text-slate-500 sm:px-6">
              <span>Smart Learning Management &amp; Skill Recommendation Platform</span>
              <span>Enterprise Prototype</span>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </LearnerProvider>
  );
}

export default App;
