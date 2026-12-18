import { useId } from 'react';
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
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const pct = clamp(Number(value) || 0, 0, 100);
  const offset = CIRCUMFERENCE - (CIRCUMFERENCE * pct) / 100;
  const isPaint = typeof color === 'string' && color.startsWith('var(');

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      role="img"
      aria-label={label || `${Math.round(pct)} percent complete`}
    >
      <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity="0.95" />
            <stop offset="100%" stopColor={color} stopOpacity="0.65" />
          </linearGradient>
        </defs>
        <circle cx="70" cy="70" r={RADIUS} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx="70"
          cy="70"
          r={RADIUS}
          fill="none"
          stroke={isPaint ? `url(#${gradientId})` : color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          style={{
            opacity: pct > 0 ? 1 : 0,
            transition: 'stroke-dashoffset 700ms cubic-bezier(0.2, 0, 0, 1), opacity 200ms ease',
            filter: pct > 0 ? `drop-shadow(0 0 8px color-mix(in srgb, ${color} 45%, transparent))` : undefined,
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        {children}
      </div>
    </div>
  );
}
