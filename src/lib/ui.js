/**
 * Shared class recipes. Keeping Tailwind class strings in one static module
 * ensures they are always discoverable by the Tailwind compiler and keeps the
 * visual language consistent across every page.
 */
export const CARD = 'dt-card bg-surface-container-low border border-outline-variant rounded-lg';

export const CARD_INTERACTIVE =
  'dt-card dt-card-hover bg-surface-container-low border border-outline-variant rounded-lg';

export const TILE =
  'rounded-[12px] border border-outline-variant/80 bg-surface-container/65';

export const TILE_INTERACTIVE =
  'rounded-[12px] border border-outline-variant/80 bg-surface-container/65 transition-colors duration-150 hover:border-primary/35 hover:bg-surface-container-high/70';

export const ICON_TILE =
  'flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px]';

export const EYEBROW =
  'inline-flex items-center gap-1.5 font-label text-[10px] font-semibold uppercase tracking-[0.18em] text-on-surface-variant';

export const BTN_PRIMARY =
  'dt-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-primary-container text-on-primary-container font-label text-label-lg font-semibold transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-surface-container-high text-on-surface border border-outline-variant font-label text-label-lg font-medium transition-colors duration-150 hover:bg-surface-container-highest hover:border-outline/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none';

export const BTN_GHOST =
  'inline-flex items-center justify-center gap-2 px-3 py-2 rounded-[10px] text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 font-label text-label-lg';

export const BTN_DANGER =
  'inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[10px] bg-error-container text-on-error-container border border-error/30 font-label text-label-lg font-semibold transition duration-150 hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error disabled:opacity-55 disabled:cursor-not-allowed disabled:pointer-events-none';

export const ICON_BTN =
  'inline-flex items-center justify-center w-9 h-9 rounded-[10px] bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface hover:border-outline/50 transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const INPUT =
  'w-full rounded-[12px] bg-surface-container-lowest border border-outline-variant text-on-surface text-body-md px-3.5 py-2.5 placeholder:text-on-surface-variant/60 focus:border-primary/70 focus:outline-none focus:ring-4 focus:ring-primary/12 transition-[border-color,box-shadow] duration-150 disabled:opacity-60 disabled:cursor-not-allowed';

export const INPUT_ERROR = 'border-error focus:border-error focus:ring-error/15';

export const LABEL = 'mb-1.5 block font-label text-label-md font-medium text-on-surface';

export const FIELD_ERROR = 'mt-1.5 font-body text-body-sm text-error';

export const SECTION_TITLE = 'font-headline text-title-lg text-on-surface';

export const CARD_LABEL = 'font-label text-label-md text-on-surface-variant';

export const BADGE_BASE =
  'inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-label text-label-sm whitespace-nowrap';

export const PRIORITY_STYLES = {
  High: 'bg-error/12 text-error border-error/25',
  Medium: 'bg-warning/12 text-warning border-warning/25',
  Low: 'bg-primary/12 text-primary border-primary/25',
};

export const GOAL_STATUS_STYLES = {
  completed: {
    label: 'Completed',
    badge: 'bg-tertiary/12 text-tertiary border-tertiary/25',
  },
  'in-progress': {
    label: 'In Progress',
    badge: 'bg-primary/12 text-primary border-primary/25',
  },
  upcoming: {
    label: 'Upcoming',
    badge: 'bg-warning/12 text-warning border-warning/25',
  },
  pending: {
    label: 'Pending',
    badge: 'bg-warning/12 text-warning border-warning/25',
  },
};

export const BLOCK_STATUS_STYLES = {
  completed: {
    label: 'Completed',
    card: 'bg-tertiary/[0.08] border-tertiary/30 hover:border-tertiary/50',
    badge: 'bg-tertiary/12 text-tertiary border-tertiary/25',
    timeText: 'text-on-surface-variant',
    accent: 'var(--dt-tertiary)',
  },
  'in-progress': {
    label: 'In Progress',
    card: 'bg-primary/[0.12] border-primary/50 ring-1 ring-primary/15 hover:border-primary/70',
    badge: 'bg-primary/15 text-primary border-primary/30',
    timeText: 'text-primary',
    accent: 'var(--dt-primary-container)',
  },
  upcoming: {
    label: 'Upcoming',
    card: 'bg-surface-container border-outline-variant hover:border-primary/40',
    badge: 'bg-surface-container-high text-on-surface-variant border-outline-variant',
    timeText: 'text-on-surface-variant',
    accent: 'var(--dt-warning)',
  },
  missed: {
    label: 'Missed',
    card: 'bg-error/[0.08] border-error/30 hover:border-error/50',
    badge: 'bg-error/12 text-error border-error/25',
    timeText: 'text-error',
    accent: 'var(--dt-error)',
  },
};

export const TONE_TEXT = {
  primary: 'text-primary',
  secondary: 'text-secondary',
  tertiary: 'text-tertiary',
  warning: 'text-warning',
  error: 'text-error',
};

export const TONE_BG = {
  primary: 'bg-primary-container',
  secondary: 'bg-secondary-container',
  tertiary: 'bg-tertiary-container',
  warning: 'bg-warning-container',
  error: 'bg-error-container',
};

export const TONE_BUBBLE = {
  primary: 'bg-primary/12 text-primary',
  secondary: 'bg-secondary/12 text-secondary',
  tertiary: 'bg-tertiary/12 text-tertiary',
  warning: 'bg-warning/12 text-warning',
  error: 'bg-error/12 text-error',
};

export const TONE_TILE = {
  primary: 'dt-icon-tile bg-primary-container text-on-primary-container',
  secondary: 'dt-icon-tile bg-secondary-container text-on-secondary-container',
  tertiary: 'dt-icon-tile bg-tertiary-container text-on-tertiary-container',
  warning: 'dt-icon-tile bg-warning-container text-on-warning-container',
  error: 'dt-icon-tile bg-error-container text-on-error-container',
};
