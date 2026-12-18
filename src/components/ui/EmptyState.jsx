import { classNames } from '../../lib/dateUtils';

export default function EmptyState({
  icon = 'inbox',
  title = 'Nothing here yet',
  description = '',
  action = null,
  className = '',
  compact = false,
}) {
  return (
    <div
      className={classNames(
        'flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-outline-variant bg-surface-container/40 text-center',
        compact ? 'px-4 py-7' : 'px-6 py-11',
        className,
      )}
    >
      <span
        className="flex h-11 w-11 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-high text-on-surface-variant"
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-[21px]">{icon}</span>
      </span>
      <div className="max-w-sm">
        <h3 className="font-headline text-title-md text-on-surface">{title}</h3>
        {description ? (
          <p className="mt-1 font-body text-body-sm text-on-surface-variant">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
