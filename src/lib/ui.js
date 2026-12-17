/**
 * Shared class recipes. Keeping Tailwind class strings in one static module
 * ensures they are always discoverable by the Tailwind compiler and keeps the
 * visual language consistent across every page.
 */
export const CARD =
  'bg-surface-container-low border border-outline-variant rounded-md';

export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-primary-container text-on-primary-container font-label text-label-lg font-semibold hover:bg-primary transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 disabled:cursor-not-allowed disabled:pointer-events-none';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-surface-container-high text-on-surface border border-outline-variant hover:bg-surface-container-highest transition-colors duration-150 font-label text-label-lg disabled:opacity-60 disabled:cursor-not-allowed';

export const BTN_GHOST =
  'inline-flex items-center justify-center gap-2 px-3 py-2 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors duration-150 font-label text-label-lg';

export const BTN_DANGER =
  'inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-error-container text-on-error-container border border-error/30 font-label text-label-lg font-semibold hover:brightness-110 transition duration-150 disabled:opacity-60 disabled:cursor-not-allowed';

export const ICON_BTN =
  'inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline-variant text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed';

export const INPUT =
  'w-full rounded-[12px] bg-surface-container-lowest border border-outline-variant text-on-surface text-body-md px-3 py-2 placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed';

export const INPUT_ERROR = 'border-error focus:border-error focus:ring-error/25';

export const LABEL = 'block font-label text-label-md text-on-surface mb-1.5';

export const FIELD_ERROR = 'mt-1.5 font-body text-body-sm text-error';

export const SECTION_TITLE = 'font-headline text-title-lg text-on-surface';

export const CARD_LABEL = 'font-label text-label-md text-on-surface-variant';

export const BADGE_BASE =
  'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-label text-label-sm whitespace-nowrap';

export const PRIORITY_STYLES = {
  High: 'bg-error/15 text-error border-error/30',
  Medium: 'bg-warning/15 text-warning border-warning/30',
  Low: 'bg-primary/15 text-primary border-primary/30',
};

export const GOAL_STATUS_STYLES = {
  completed: {
    label: 'Completed',
    badge: 'bg-tertiary/15 text-tertiary border-tertiary/30',
  },
  'in-progress': {
    label: 'In Progress',
    badge: 'bg-primary/15 text-primary border-primary/30',
  },
  upcoming: {
    label: 'Upcoming',
    badge: 'bg-warning/15 text-warning border-warning/30',
  },
  pending: {
    label: 'Pending',
    badge: 'bg-warning/15 text-warning border-warning/30',
  },
};

export const BLOCK_STATUS_STYLES = {
  completed: {
    label: 'Completed',
    card: 'bg-primary/10 border-primary/30',
    badge: 'bg-tertiary/15 text-tertiary border-tertiary/30',
    timeText: 'text-on-surface-variant',
  },
  'in-progress': {
    label: 'In Progress',
    card: 'bg-secondary/15 border-secondary/45',
    badge: 'bg-primary/20 text-primary border-primary/40',
    timeText: 'text-primary',
  },
  upcoming: {
    label: 'Upcoming',
    card: 'bg-tertiary/10 border-tertiary/25',
    badge: 'bg-warning/15 text-warning border-warning/30',
    timeText: 'text-on-surface-variant',
  },
  missed: {
    label: 'Missed',
    card: 'bg-error/10 border-error/30',
    badge: 'bg-error/15 text-error border-error/30',
    timeText: 'text-error',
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
  secondary: 'bg-secondary',
  tertiary: 'bg-tertiary',
  warning: 'bg-warning',
  error: 'bg-error',
};

export const TONE_BUBBLE = {
  primary: 'bg-primary/15 text-primary',
  secondary: 'bg-secondary/15 text-secondary',
  tertiary: 'bg-tertiary/15 text-tertiary',
  warning: 'bg-warning/15 text-warning',
  error: 'bg-error/15 text-error',
};
