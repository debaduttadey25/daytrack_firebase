import { classNames, getInitials } from '../../lib/dateUtils';

const SIZES = {
  sm: 'h-7 w-7 text-[10px]',
  md: 'h-9 w-9 text-label-sm',
  lg: 'h-12 w-12 text-label-lg',
  xl: 'h-16 w-16 text-title-lg',
};

export default function Avatar({ name = 'DayTrack User', size = 'md', className = '' }) {
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={classNames(
        'inline-flex shrink-0 select-none items-center justify-center rounded-full border border-outline-variant/60 bg-gradient-to-br from-primary-container to-secondary-container font-label font-semibold tracking-wide text-on-secondary-container',
        SIZES[size] || SIZES.md,
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}
