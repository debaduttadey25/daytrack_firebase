import { Link, NavLink } from 'react-router-dom';
import Avatar from '../ui/Avatar';
import { useAuth } from '../../context/auth-context';
import { APP_NAME, APP_TAGLINE, NAV_ITEMS } from '../../lib/constants';
import { classNames } from '../../lib/dateUtils';

export default function SidebarContent({ onNavigate, onCollapse }) {
  const { user } = useAuth();

  return (
    <>
      <div className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/dashboard"
            onClick={onNavigate}
            className="flex min-w-0 flex-1 items-center gap-3 rounded px-2 py-1.5 transition-colors hover:bg-surface-container/60"
            aria-label={`${APP_NAME} dashboard`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                bolt
              </span>
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-headline text-title-lg leading-tight text-on-surface">
                {APP_NAME}
              </span>
              <span className="truncate font-label text-label-sm text-on-surface-variant">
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
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-surface-container text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-high hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                keyboard_double_arrow_left
              </span>
            </button>
          ) : null}
        </div>

        <nav aria-label="Primary Navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                classNames(
                  'flex items-center gap-3 rounded border px-3 py-2.5 transition-colors duration-150',
                  isActive
                    ? 'border-outline-variant bg-surface-container-high font-semibold text-primary'
                    : 'border-transparent text-on-surface-variant hover:bg-surface-container hover:text-on-surface',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className="material-symbols-outlined text-[20px]"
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
        </nav>
      </div>

      <div className="mt-6 border-t border-outline-variant pt-4">
        <Link
          to="/settings"
          onClick={onNavigate}
          aria-label={`Open profile and settings for ${user?.name || 'DayTrack User'}`}
          className="group flex items-center gap-3 rounded border border-transparent px-2 py-2 transition-colors duration-150 hover:border-outline-variant hover:bg-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Avatar name={user?.name || 'DayTrack User'} size="md" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span
              className="truncate font-label text-label-lg text-on-surface"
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
