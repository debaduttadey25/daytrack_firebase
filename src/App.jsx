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
import { useAppData } from './context/data-context';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import NotFoundPage from './pages/NotFoundPage';
import { APP_NAME } from './lib/constants';
import { BTN_PRIMARY, BTN_SECONDARY } from './lib/ui';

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
      className="dt-app-bg flex min-h-screen flex-col items-center justify-center gap-4 bg-surface font-body text-on-surface antialiased"
    >
      <div className="relative">
        <span className="dt-icon-tile flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container text-white">
          <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
            bolt
          </span>
        </span>
        <span className="absolute -inset-3 -z-10 rounded-[24px] bg-primary/20 blur-xl" aria-hidden="true" />
      </div>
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

function getRedirectTarget(location) {
  const from = location.state?.from;
  if (!from) return '/dashboard';
  if (typeof from === 'string') return from;
  return `${from.pathname || '/dashboard'}${from.search || ''}${from.hash || ''}`;
}

function WorkspaceSyncError({ message, onRetry, onSignOut }) {
  return (
    <div
      role="alert"
      className="flex min-h-screen items-center justify-center bg-surface p-4 font-body text-on-surface antialiased sm:p-6"
    >
      <div className="dt-card dt-slide-up w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-low p-6 sm:p-8">
        <span
          className="flex h-12 w-12 items-center justify-center rounded-xl bg-error/12 text-error"
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[26px]">cloud_off</span>
        </span>
        <h1 className="mt-4 font-headline text-headline-md text-on-surface">
          Couldn&rsquo;t load your workspace
        </h1>
        <p className="mt-2 font-body text-body-md text-on-surface-variant">{message}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={onRetry} className={BTN_PRIMARY}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            Try Again
          </button>
          <button type="button" onClick={onSignOut} className={BTN_SECONDARY}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

function ProtectedRoute() {
  const { isAuthenticated, loading, logout } = useAuth();
  const { loading: dataLoading, loadError, retrySync } = useAppData();
  const location = useLocation();

  if (loading) return <FullScreenLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (loadError) {
    return (
      <WorkspaceSyncError
        message={loadError}
        onRetry={retrySync}
        onSignOut={() => {
          logout().catch(() => {});
        }}
      />
    );
  }
  if (dataLoading) return <FullScreenLoader label="Syncing your workspace…" />;
  return <Outlet />;
}

function PublicOnlyRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) return <FullScreenLoader label="Checking your session…" />;
  if (isAuthenticated) return <Navigate to={getRedirectTarget(location)} replace />;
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
