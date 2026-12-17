import { clamp } from '../../lib/dateUtils';

const RADIUS = 58;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function ProgressRing({
  value = 0,
  stroke = 12,
  color = 'var(--dt-primary-container)',
  track = 'var(--dt-surface-container-high)',
  className = 'h-40 w-40',
  label,
  children,
}) {
  const pct = clamp(Number(value) || 0, 0, 100);
  const offset = CIRCUMFERENCE - (CIRCUMFERENCE * pct) / 100;

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      role="img"
      aria-label={label || `${Math.round(pct)} percent complete`}
    >
      <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
        <circle cx="70" cy="70" r={RADIUS} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx="70"
          cy="70"
          r={RADIUS}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          style={{
            opacity: pct > 0 ? 1 : 0,
            transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0, 0, 1), opacity 200ms ease',
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
