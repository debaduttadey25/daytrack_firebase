import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../ui/Avatar';
import { useAppData } from '../../context/data-context';
import { useAuth } from '../../context/auth-context';
import { useTimer } from '../../context/timer-context';
import {
  formatHeaderDate,
  formatTimer,
  getFirstName,
  getGreeting,
} from '../../lib/dateUtils';
import { TONE_BUBBLE } from '../../lib/ui';

function NotificationsPanel({ notifications, unreadIds, onMarkAllRead, onClose }) {
  const unreadCount = unreadIds.size;

  return (
    <div
      role="dialog"
      aria-label="Notifications"
      className="dt-slide-up absolute right-0 top-full z-40 mt-3 w-[min(23rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low shadow-[0_28px_70px_-24px_rgba(0,0,0,0.65)]"
    >
      <header className="flex items-center justify-between gap-3 border-b border-outline-variant px-4 py-3.5">
        <div>
          <h2 className="font-headline text-title-md text-on-surface">Notifications</h2>
          <p className="mt-0.5 font-body text-body-sm text-on-surface-variant">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
          </p>
        </div>
        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={onMarkAllRead}
            className="rounded-lg px-2 py-1 font-label text-label-md text-primary transition-colors hover:bg-primary/10"
          >
            Mark all read
          </button>
        ) : null}
      </header>

      <div className="max-h-[22rem] overflow-y-auto">
        {notifications.length === 0 ? (
          <p className="px-4 py-8 text-center font-body text-body-sm text-on-surface-variant">
            Nothing needs your attention right now.
          </p>
        ) : (
          notifications.map((notification) => {
            const isUnread = unreadIds.has(notification.id);
            return (
              <Link
                key={notification.id}
                to={notification.to}
                onClick={onClose}
                className="flex gap-3 border-b border-outline-variant/60 px-4 py-3 transition-colors last:border-b-0 hover:bg-surface-container/70"
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    TONE_BUBBLE[notification.tone] || TONE_BUBBLE.primary
                  }`}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {notification.icon}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2">
                    <span className="font-label text-label-lg text-on-surface">
                      {notification.title}
                    </span>
                    {isUnread ? (
                      <span
                        className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                        aria-label="Unread"
                      />
                    ) : null}
                  </span>
                  <span className="mt-0.5 block font-body text-body-sm text-on-surface-variant">
                    {notification.body}
                  </span>
                </span>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}

export default function Header({ sidebarOpen, onToggleSidebar, onOpenMenu, onOpenSearch }) {
  const { user } = useAuth();
  const { today, notifications, unreadNotifications, markNotificationsRead } = useAppData();
  const timer = useTimer();
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    if (!notificationsOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notificationsOpen]);

  const unreadIds = useMemo(
    () => new Set(unreadNotifications.map((notification) => notification.id)),
    [unreadNotifications],
  );

  const handleMarkAllRead = () => {
    markNotificationsRead(notifications.map((notification) => notification.id));
  };

  return (
    <header className="dt-glass-header sticky top-0 z-30 flex h-[68px] items-center justify-between gap-3 border-b border-outline-variant/70 px-4 sm:gap-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {!sidebarOpen ? (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Open navigation sidebar"
            aria-controls="app-sidebar"
            aria-expanded={false}
            title="Open sidebar"
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-container text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface lg:flex"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              menu
            </span>
          </button>
        ) : null}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-container text-on-surface-variant hover:text-on-surface lg:hidden"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            menu
          </span>
        </button>
        <div className="flex min-w-0 flex-col">
          <h1 className="truncate font-headline text-[17px] font-semibold leading-tight tracking-tight text-on-surface">
            {getGreeting()}, {getFirstName(user?.name)}!
          </h1>
          <p className="mt-0.5 truncate font-body text-body-sm text-on-surface-variant">
            {formatHeaderDate(today)}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        {timer.running ? (
          <Link
            to="/focus"
            className="hidden items-center gap-2 rounded-full border border-primary/35 bg-primary/10 px-3 py-1.5 text-primary transition-colors hover:bg-primary/20 sm:inline-flex"
            aria-label={`Focus timer running, ${formatTimer(timer.remainingSec)} remaining`}
          >
            <span className="dt-pulse-dot h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              timer
            </span>
            <span className="font-mono text-mono-md tabular-nums">{formatTimer(timer.remainingSec)}</span>
          </Link>
        ) : null}

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search goals, schedule, or pages"
          aria-keyshortcuts="Control+K Meta+K"
          className="hidden w-60 items-center gap-2.5 rounded-[12px] border border-outline-variant bg-surface-container/70 px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-surface-container-high/70 md:flex xl:w-72"
        >
          <span className="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">
            search
          </span>
          <span className="min-w-0 flex-1 truncate font-body text-body-sm text-on-surface-variant">
            Search goals, blocks, pages…
          </span>
          <kbd className="dt-kbd hidden shrink-0 lg:inline-block">Ctrl K</kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search goals, schedule, or pages"
          className="flex h-9 w-9 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-container text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface md:hidden"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            search
          </span>
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotificationsOpen((open) => !open)}
            aria-label={
              unreadIds.size > 0
                ? `Notifications, ${unreadIds.size} unread`
                : 'Notifications, all caught up'
            }
            aria-haspopup="dialog"
            aria-expanded={notificationsOpen}
            className="relative flex h-9 w-9 items-center justify-center rounded-[10px] border border-outline-variant bg-surface-container text-on-surface-variant transition-colors hover:bg-surface-container-high hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              notifications
            </span>
            {unreadIds.size > 0 ? (
              <span
                className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary-container px-1 font-mono text-[10px] font-semibold leading-none text-on-primary-container ring-2 ring-surface"
                aria-hidden="true"
              >
                {unreadIds.size > 9 ? '9+' : unreadIds.size}
              </span>
            ) : null}
          </button>

          {notificationsOpen ? (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setNotificationsOpen(false)}
                aria-hidden="true"
              />
              <NotificationsPanel
                notifications={notifications}
                unreadIds={unreadIds}
                onMarkAllRead={handleMarkAllRead}
                onClose={() => setNotificationsOpen(false)}
              />
            </>
          ) : null}
        </div>

        <Link
          to="/settings"
          aria-label="Open profile and settings"
          className="rounded-full transition-shadow hover:ring-2 hover:ring-primary/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Avatar name={user?.name || 'DayTrack User'} size="md" />
        </Link>
      </div>
    </header>
  );
}
