import { lazy, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AppShell from './components/layout/AppShell';
import { AuthProvider } from './context/AuthProvider';
import { DataProvider } from './context/DataProvider';
import { ThemeProvider } from './context/ThemeProvider';
import { useAuth } from './context/auth-context';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import { APP_NAME } from './lib/constants';

// Heavier workspace pages (including the charting library) are split into
// separate chunks and streamed in on first visit.
const GoalsPage = lazy(() => import('./pages/GoalsPage'));
const TimetablePage = lazy(() => import('./pages/TimetablePage'));
const FocusPage = lazy(() => import('./pages/FocusPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function FullScreenLoader({ label = 'Loading your workspace…' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface font-body text-on-surface antialiased"
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-container text-on-primary-container">
        <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
          bolt
        </span>
      </span>
      <div className="flex items-center gap-2 font-body text-body-md text-on-surface-variant">
        <span className="material-symbols-outlined dt-spin text-[18px]" aria-hidden="true">
          progress_activity
        </span>
        <span>{label}</span>
      </div>
      <span className="sr-only">{APP_NAME}</span>
    </div>
  );
}

function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return <Outlet />;
}

function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return <FullScreenLoader label="Checking your session…" />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/goals" element={<GoalsPage />} />
          <Route path="/timetable" element={<TimetablePage />} />
          <Route path="/focus" element={<FocusPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <ScrollToTop />
            <AppRoutes />
            <Toaster
              position="top-right"
              gutter={10}
              containerStyle={{ zIndex: 9999 }}
              toastOptions={{
                duration: 3200,
                style: {
                  background: 'var(--dt-surface-container-high)',
                  color: 'var(--dt-on-surface)',
                  border: '1px solid var(--dt-outline-variant)',
                  borderRadius: '12px',
                  padding: '10px 14px',
                  fontSize: '13px',
                  lineHeight: '18px',
                  fontFamily: 'var(--font-body)',
                  boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28)',
                  maxWidth: '420px',
                },
                success: {
                  iconTheme: {
                    primary: 'var(--dt-tertiary)',
                    secondary: 'var(--dt-surface-container-high)',
                  },
                },
                error: {
                  iconTheme: {
                    primary: 'var(--dt-error)',
                    secondary: 'var(--dt-surface-container-high)',
                  },
                },
              }}
            />
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
