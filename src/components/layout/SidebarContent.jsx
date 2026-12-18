import { Link, NavLink } from 'react-router-dom';
import Avatar from '../ui/Avatar';
import { useAuth } from '../../context/auth-context';
import { useAppData } from '../../context/data-context';
import { APP_NAME, APP_TAGLINE, NAV_ITEMS } from '../../lib/constants';
import { classNames } from '../../lib/dateUtils';

export default function SidebarContent({ onNavigate, onCollapse }) {
  const { user } = useAuth();
  const { settings } = useAppData();
  const isPro = settings?.plan === 'pro';

  return (
    <>
      <div className="flex flex-col gap-7">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/dashboard"
            onClick={onNavigate}
            className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl px-1.5 py-1.5 transition-colors hover:bg-surface-container/70"
            aria-label={`${APP_NAME} dashboard`}
          >
            <span className="dt-icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-gradient-to-br from-primary-container to-secondary-container text-white">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                bolt
              </span>
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-display text-[19px] font-bold leading-tight tracking-tight text-on-surface">
                {APP_NAME}
              </span>
              <span className="truncate text-[10px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant">
                {APP_TAGLINE}
              </span>
            </span>
          </Link>

          {onCollapse ? (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-on-surface-variant transition-colors duration-150 hover:border-outline-variant hover:bg-surface-container hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                keyboard_double_arrow_left
              </span>
            </button>
          ) : null}
        </div>

        <nav aria-label="Primary Navigation" className="flex flex-col gap-6">
          {[
            {
              label: 'Workspace',
              items: NAV_ITEMS.filter((item) =>
                ['/dashboard', '/goals', '/timetable'].includes(item.to),
              ),
            },
            {
              label: 'Insights',
              items: NAV_ITEMS.filter((item) =>
                ['/focus', '/reports', '/analytics'].includes(item.to),
              ),
            },
          ].map((group) => (
            <div key={group.label} className="flex flex-col gap-1">
              <p className="mb-1 px-3 font-label text-[10px] font-semibold uppercase tracking-[0.2em] text-on-surface-variant/65">
                {group.label}
              </p>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    classNames(
                      'group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all duration-150',
                      isActive
                        ? 'border-primary/20 bg-gradient-to-r from-primary/15 via-primary/[0.06] to-transparent font-semibold text-on-surface shadow-[0_8px_20px_-14px_color-mix(in_srgb,var(--dt-primary-container)_70%,transparent)]'
                        : 'border-transparent text-on-surface-variant hover:bg-surface-container/80 hover:text-on-surface',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={classNames(
                          'absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-opacity',
                          isActive ? 'opacity-100' : 'opacity-0',
                        )}
                        aria-hidden="true"
                      />
                      <span
                        className={classNames(
                          'material-symbols-outlined text-[20px] transition-colors',
                          isActive
                            ? 'text-primary'
                            : 'text-on-surface-variant group-hover:text-on-surface',
                        )}
                        data-filled={isActive ? 'true' : undefined}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      <span className="font-label text-label-lg">{item.label}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          ))}

          <div className="flex flex-col gap-1">
            <p className="mb-1 px-3 font-label text-[10px] font-semibold uppercase tracking-[0.2em] text-on-surface-variant/65">
              Account
            </p>
            <NavLink
              to="/settings"
              onClick={onNavigate}
              className={({ isActive }) =>
                classNames(
                  'group relative flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-all duration-150',
                  isActive
                    ? 'border-primary/20 bg-gradient-to-r from-primary/15 via-primary/[0.06] to-transparent font-semibold text-on-surface'
                    : 'border-transparent text-on-surface-variant hover:bg-surface-container/80 hover:text-on-surface',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={classNames(
                      'absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-opacity',
                      isActive ? 'opacity-100' : 'opacity-0',
                    )}
                    aria-hidden="true"
                  />
                  <span
                    className={classNames(
                      'material-symbols-outlined text-[20px] transition-colors',
                      isActive
                        ? 'text-primary'
                        : 'text-on-surface-variant group-hover:text-on-surface',
                    )}
                    data-filled={isActive ? 'true' : undefined}
                    aria-hidden="true"
                  >
                    settings
                  </span>
                  <span className="font-label text-label-lg">Settings</span>
                </>
              )}
            </NavLink>
          </div>
        </nav>

        <div className="rounded-xl border border-outline-variant/80 bg-surface-container/60 p-3.5">
          <div className="flex items-center gap-2.5">
            <span
              className={classNames(
                'dt-icon-tile flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                isPro
                  ? 'bg-gradient-to-br from-tertiary-container to-primary-container text-white'
                  : 'bg-surface-container-highest text-on-surface-variant',
              )}
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[17px]">
                {isPro ? 'workspace_premium' : 'auto_awesome'}
              </span>
            </span>
            <div className="min-w-0">
              <p className="truncate font-label text-label-md font-semibold text-on-surface">
                {isPro ? 'Pro plan' : 'Free plan'}
              </p>
              <p className="truncate font-body text-[11px] text-on-surface-variant">
                {isPro ? 'Unlimited AI chats' : '4 saved AI chats / day'}
              </p>
            </div>
          </div>
          <Link
            to="/settings"
            onClick={onNavigate}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-2.5 py-1.5 font-label text-label-sm font-medium text-on-surface transition-colors hover:border-primary/40 hover:text-primary"
          >
            {isPro ? 'Manage plan' : 'Upgrade to Pro'}
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </div>

      <div className="mt-6 border-t border-outline-variant/70 pt-4">
        <Link
          to="/settings"
          onClick={onNavigate}
          aria-label={`Open profile and settings for ${user?.name || 'DayTrack User'}`}
          className="group flex items-center gap-3 rounded-xl border border-transparent px-2 py-2 transition-colors duration-150 hover:border-outline-variant hover:bg-surface-container/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Avatar name={user?.name || 'DayTrack User'} size="md" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              className="truncate font-label text-label-lg font-medium text-on-surface"
              title={user?.name}
            >
              {user?.name || 'DayTrack User'}
            </span>
            <span
              className="truncate font-body text-body-sm text-on-surface-variant"
              title={user?.role}
            >
              {user?.role || 'Productivity Enthusiast'}
            </span>
          </span>
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-variant transition-colors group-hover:text-primary"
            aria-hidden="true"
          >
            chevron_right
          </span>
        </Link>
      </div>
    </>
  );
}
