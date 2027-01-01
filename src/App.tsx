import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/ToastContainer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { CoursesPage } from './pages/CoursesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { AboutPage } from './pages/AboutPage';
import { IncomeSourcesPage } from './pages/IncomeSourcesPage';
import { ContactPage } from './pages/ContactPage';
import { LegalPage } from './pages/LegalPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminLoginPage } from './pages/admin/AdminLoginPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AffiliateProgramPage } from './pages/AffiliateProgramPage';
import { AffiliateDashboardPage } from './pages/AffiliateDashboardPage';
import { AffiliateLinksPage } from './pages/AffiliateLinksPage';
import { AffiliateTrackingPage } from './pages/AffiliateTrackingPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ReferralTracker } from './components/ReferralTracker';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F6F2FF] text-[#0E0A1F] overflow-x-hidden">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <BrowserRouter>
          <ScrollToTop />
          <ReferralTracker />
          <Routes>
            {/* Public Storefront Routes */}
            <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
            <Route path="/courses" element={<PublicLayout><CoursesPage /></PublicLayout>} />
            <Route path="/courses/:slug" element={<PublicLayout><CourseDetailPage /></PublicLayout>} />
            <Route path="/course/:slug" element={<PublicLayout><CourseDetailPage /></PublicLayout>} />
            <Route path="/about" element={<PublicLayout><AboutPage /></PublicLayout>} />
            <Route path="/affiliate" element={<PublicLayout><AffiliateProgramPage /></PublicLayout>} />
            <Route path="/leaderboard" element={<PublicLayout><LeaderboardPage /></PublicLayout>} />
            <Route
              path="/income-sources"
              element={
                <PublicLayout>
                  <ProtectedRoute>
                    <IncomeSourcesPage />
                  </ProtectedRoute>
                </PublicLayout>
              }
            />
            <Route path="/contact" element={<PublicLayout><ContactPage /></PublicLayout>} />
            <Route path="/legal/:type" element={<PublicLayout><LegalPage /></PublicLayout>} />
            <Route path="/login" element={<PublicLayout><LoginPage /></PublicLayout>} />
            <Route path="/register" element={<PublicLayout><RegisterPage /></PublicLayout>} />

            {/* Affiliate Partner Dashboard & Links (Protected) */}
            <Route
              path="/affiliate/dashboard"
              element={
                <PublicLayout>
                  <ProtectedRoute>
                    <AffiliateDashboardPage />
                  </ProtectedRoute>
                </PublicLayout>
              }
            />
            <Route
              path="/affiliate/links"
              element={
                <PublicLayout>
                  <ProtectedRoute>
                    <AffiliateLinksPage />
                  </ProtectedRoute>
                </PublicLayout>
              }
            />
            <Route
              path="/affiliate/tracking"
              element={
                <PublicLayout>
                  <ProtectedRoute>
                    <AffiliateTrackingPage />
                  </ProtectedRoute>
                </PublicLayout>
              }
            />

            {/* Learner Protected Routes */}
            <Route
              path="/dashboard"
              element={
                <PublicLayout>
                  <ProtectedRoute>
                    <UserDashboardPage />
                  </ProtectedRoute>
                </PublicLayout>
              }
            />
            <Route
              path="/profile"
              element={
                <PublicLayout>
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                </PublicLayout>
              }
            />

            {/* Admin Routes (isolated layout matching SkillsBazzar /admin) */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireAdmin>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <ToastContainer />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
