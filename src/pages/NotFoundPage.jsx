import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/auth-context';
import { BTN_PRIMARY, BTN_SECONDARY, CARD } from '../lib/ui';

export default function NotFoundPage() {
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const homeTo = isAuthenticated ? '/dashboard' : '/login';
  const homeLabel = isAuthenticated ? 'Back to Dashboard' : 'Go to Sign In';

  return (
    <div className="dt-app-bg relative flex min-h-screen items-center justify-center overflow-hidden bg-surface px-4 py-12 font-body text-on-surface antialiased">
      <div
        className="pointer-events-none absolute -left-32 -top-32 h-[26rem] w-[26rem] rounded-full bg-primary-container/20 blur-[110px]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-secondary-container/20 blur-[120px]"
        aria-hidden="true"
      />
      <div className="dt-grid-bg pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />

      <main className={`${CARD} dt-slide-up relative z-10 flex w-full max-w-lg flex-col items-center gap-5 p-8 text-center`}>
        <span
          className="dt-icon-tile flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-container to-secondary-container text-white"
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[32px]">explore_off</span>
        </span>

        <div>
          <p className="font-mono text-mono-md uppercase tracking-[0.2em] text-primary">Error 404</p>
          <h1 className="mt-2 font-headline text-headline-lg text-on-surface">This page is off the schedule</h1>
          <p className="mt-2 font-body text-body-md text-on-surface-variant">
            We could not find{' '}
            <span className="break-all font-mono text-[13px] text-on-surface">{location.pathname}</span>.
            The link may be outdated, or the page may have moved.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to={homeTo} className={BTN_PRIMARY}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            {homeLabel}
          </Link>
          {isAuthenticated ? (
            <Link to="/timetable" className={BTN_SECONDARY}>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                calendar_today
              </span>
              Open Timetable
            </Link>
          ) : null}
        </div>
      </main>
    </div>
  );
}
