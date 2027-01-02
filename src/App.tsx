import { Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/ToastContainer';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { ReferralTracker } from './components/ReferralTracker';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { SEO } from './components/SEO';

const CoursesPage = lazyWithRetry(() => import('./pages/CoursesPage').then((m) => ({ default: m.CoursesPage })));
const CourseDetailPage = lazyWithRetry(() => import('./pages/CourseDetailPage').then((m) => ({ default: m.CourseDetailPage })));
const AboutPage = lazyWithRetry(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const IncomeSourcesPage = lazyWithRetry(() => import('./pages/IncomeSourcesPage').then((m) => ({ default: m.IncomeSourcesPage })));
const ContactPage = lazyWithRetry(() => import('./pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const LegalPage = lazyWithRetry(() => import('./pages/LegalPage').then((m) => ({ default: m.LegalPage })));
const LoginPage = lazyWithRetry(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazyWithRetry(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const UserDashboardPage = lazyWithRetry(() => import('./pages/UserDashboardPage').then((m) => ({ default: m.UserDashboardPage })));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const AdminLoginPage = lazyWithRetry(() => import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage })));
const AdminDashboardPage = lazyWithRetry(() => import('./pages/admin/AdminDashboardPage'));
const AffiliateProgramPage = lazyWithRetry(() => import('./pages/AffiliateProgramPage').then((m) => ({ default: m.AffiliateProgramPage })));
const AffiliateDashboardPage = lazyWithRetry(() => import('./pages/AffiliateDashboardPage').then((m) => ({ default: m.AffiliateDashboardPage })));
const AffiliateLinksPage = lazyWithRetry(() => import('./pages/AffiliateLinksPage').then((m) => ({ default: m.AffiliateLinksPage })));
const AffiliateTrackingPage = lazyWithRetry(() => import('./pages/AffiliateTrackingPage').then((m) => ({ default: m.AffiliateTrackingPage })));
const LeaderboardPage = lazyWithRetry(() => import('./pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));

function RouteFallback() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[#020817]">
      <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#168DFF] border-t-transparent" />
    </div>
  );
}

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
      <SEO />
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
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Storefront Routes */}
              <Route path="/" element={<PublicLayout><HomePage /></PublicLayout>} />
              <Route path="/courses" element={<PublicLayout><CoursesPage /></PublicLayout>} />
              <Route
                path="/courses/:slug"
                element={
                  <PublicLayout>
                    <ProtectedRoute>
                      <CourseDetailPage />
                    </ProtectedRoute>
                  </PublicLayout>
                }
              />
              <Route
                path="/course/:slug"
                element={
                  <PublicLayout>
                    <ProtectedRoute>
                      <CourseDetailPage />
                    </ProtectedRoute>
                  </PublicLayout>
                }
              />
              <Route path="/about" element={<PublicLayout><AboutPage /></PublicLayout>} />
              <Route path="/affiliate" element={<PublicLayout><AffiliateProgramPage /></PublicLayout>} />
              <Route path="/leaderboard" element={<PublicLayout><LeaderboardPage /></PublicLayout>} />
              <Route path="/income-sources" element={<PublicLayout><IncomeSourcesPage /></PublicLayout>} />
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
          </Suspense>
          <ToastContainer />
        </BrowserRouter>
      </AppProvider>
    </ErrorBoundary>
  );
}
