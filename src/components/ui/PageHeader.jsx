import { classNames } from '../../lib/dateUtils';

/**
 * Consistent page-level heading used across every workspace screen.
 * Keeps the eyebrow, title, supporting copy, and primary actions aligned
 * with the same rhythm and typography everywhere.
 */
export default function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
  className = '',
}) {
  return (
    <header
      className={classNames(
        'flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 inline-flex items-center gap-2 font-label text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
            {eyebrow}
          </p>
        ) : null}
        <h2 className="font-headline text-headline-lg text-on-surface">{title}</h2>
        {description ? (
          <p className="mt-1.5 max-w-2xl font-body text-body-md text-on-surface-variant">
            {description}
          </p>
        ) : null}
        {children}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
      ) : null}
    </header>
  );
}
