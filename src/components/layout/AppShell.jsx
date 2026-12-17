import { Suspense, useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import SearchDialog from './SearchDialog';
import SidebarContent from './SidebarContent';
import { TimerProvider } from '../../context/TimerProvider';
import { STORAGE_KEYS, readStorage, writeStorage } from '../../lib/storage';

function MobileDrawer({ onClose }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div
        className="dt-fade-in absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className="dt-sidebar dt-slide-up absolute inset-y-0 left-0 flex w-[280px] max-w-[86vw] flex-col justify-between overflow-y-auto border-r border-outline-variant/80 p-4 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
        <SidebarContent onNavigate={onClose} />
      </aside>
    </div>
  );
}

function ShellLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(
    () => readStorage(STORAGE_KEYS.sidebar, true) !== false,
  );
  const location = useLocation();

  useEffect(() => {
    writeStorage(STORAGE_KEYS.sidebar, sidebarOpen);
  }, [sidebarOpen]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen((open) => !open);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // A mobile drawer should never survive a route transition (e.g. browser back).
  const [drawerLocationKey, setDrawerLocationKey] = useState(location.key);
  if (drawerLocationKey !== location.key) {
    setDrawerLocationKey(location.key);
    if (mobileOpen) setMobileOpen(false);
  }

  return (
    <div className="dt-app-bg flex min-h-screen bg-surface font-body text-on-surface antialiased">
      {sidebarOpen ? (
        <aside
          id="app-sidebar"
          aria-label="Sidebar"
          className="dt-sidebar dt-fade-in hidden w-[264px] shrink-0 flex-col justify-between border-r border-outline-variant/70 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-y-auto"
        >
          <SidebarContent onCollapse={toggleSidebar} />
        </aside>
      ) : null}

      {mobileOpen ? <MobileDrawer onClose={() => setMobileOpen(false)} /> : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          sidebarOpen={sidebarOpen}
          onToggleSidebar={toggleSidebar}
          onOpenMenu={() => setMobileOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />
        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1480px] px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7">
            <Suspense
              fallback={
                <div
                  role="status"
                  aria-live="polite"
                  className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-on-surface-variant"
                >
                  <span
                    className="material-symbols-outlined dt-spin text-[28px] text-primary"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                  <span className="font-body text-body-md">Loading workspace…</span>
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      {searchOpen ? <SearchDialog onClose={() => setSearchOpen(false)} /> : null}
    </div>
  );
}

export default function AppShell() {
  return (
    <TimerProvider>
      <ShellLayout />
    </TimerProvider>
  );
}
