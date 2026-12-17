import { useId, useState } from 'react';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import {
  DURATION_OPTIONS,
  GOAL_CATEGORIES,
  PRIORITIES,
} from '../../lib/constants';
import { formatDuration } from '../../lib/dateUtils';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  FIELD_ERROR,
  INPUT,
  INPUT_ERROR,
  LABEL,
} from '../../lib/ui';

function CalendarIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[18px] w-[18px]"
      aria-hidden="true"
    >
      <rect x="3" y="4.5" width="14" height="12.5" rx="2.5" />
      <path d="M3 8.5h14M6.5 2.75v3M13.5 2.75v3" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[18px] w-[18px]"
      aria-hidden="true"
    >
      <circle cx="10" cy="10" r="7.25" />
      <path d="M10 5.75V10l2.75 1.75" />
    </svg>
  );
}

function buildDurationChoices(current) {
  const values = new Set(DURATION_OPTIONS);
  if (Number.isFinite(current) && current > 0 && current <= 720) values.add(current);
  else values.add(60);
  return [...values].sort((a, b) => a - b);
}

export default function GoalFormModal({ goal = null, defaultDate, onSubmit, onClose }) {
  const formId = useId();
  const isEditing = Boolean(goal);

  const [values, setValues] = useState({
    title: goal?.title || '',
    description: goal?.description || '',
    category: goal?.category || 'Development',
    priority: goal?.priority || 'Medium',
    date: goal?.date || defaultDate,
    startTime: goal?.startTime || '17:00',
    durationMin: Number(goal?.durationMin) || 60,
    notes: goal?.notes || '',
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const setField = (field, value) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setFormError('');
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    const title = values.title.trim();

    if (!title) nextErrors.title = 'Enter a goal title.';
    else if (title.length > 120) nextErrors.title = 'Keep the title under 120 characters.';

    const durationMin = Number(values.durationMin);
    if (!Number.isFinite(durationMin) || durationMin < 15 || durationMin > 720) {
      nextErrors.durationMin = 'Choose a duration between 15 minutes and 12 hours.';
    }

    if (!values.date) nextErrors.date = 'Choose a date for this goal.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      onSubmit({
        title,
        description: values.description.trim(),
        category: values.category,
        priority: values.priority,
        date: values.date,
        startTime: values.startTime,
        durationMin,
        notes: values.notes.trim(),
      });
    } catch (error) {
      setFormError(error?.message || 'Could not save this goal. Please try again.');
    }
  };

  const titleId = `${formId}-heading`;
  const durationChoices = buildDurationChoices(values.durationMin);

  return (
    <Modal open onClose={onClose} labelledBy={titleId} className="max-w-lg">
      <form noValidate onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-outline-variant px-6 pb-4 pt-6">
          <div>
            <h2 id={titleId} className="font-headline text-title-lg text-on-surface">
              {isEditing ? 'Edit Goal' : 'Add New Goal'}
            </h2>
            <p className="mt-1 font-body text-body-sm text-on-surface-variant">
              {isEditing
                ? 'Update the outcome, timing, or context for this goal.'
                : 'Plan a measurable goal with category, priority, and time block.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-surface-container-high text-on-surface-variant transition-colors hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded border border-error/30 bg-error/10 px-3 py-2 font-body text-body-sm text-error"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                error
              </span>
              <span>{formError}</span>
            </div>
          ) : null}

          <div>
            <label htmlFor={`${formId}-title`} className={LABEL}>
              Goal title <span className="text-error">*</span>
            </label>
            <input
              id={`${formId}-title`}
              type="text"
              autoFocus
              required
              maxLength={120}
              placeholder="e.g., Complete System Design Case Study"
              value={values.title}
              onChange={(event) => setField('title', event.target.value)}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? `${formId}-title-error` : undefined}
              className={`${INPUT} ${errors.title ? INPUT_ERROR : ''}`}
            />
            {errors.title ? (
              <p id={`${formId}-title-error`} className={FIELD_ERROR}>
                {errors.title}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor={`${formId}-description`} className={LABEL}>
              Description
            </label>
            <input
              id={`${formId}-description`}
              type="text"
              maxLength={500}
              placeholder="Key deliverable or milestone"
              value={values.description}
              onChange={(event) => setField('description', event.target.value)}
              className={INPUT}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${formId}-category`} className={LABEL}>
                Category
              </label>
              <Select
                id={`${formId}-category`}
                value={values.category}
                onChange={(value) => setField('category', value)}
                options={GOAL_CATEGORIES.map((category) => ({ value: category, label: category }))}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-priority`} className={LABEL}>
                Priority
              </label>
              <Select
                id={`${formId}-priority`}
                value={values.priority}
                onChange={(value) => setField('priority', value)}
                options={PRIORITIES.map((priority) => ({ value: priority, label: priority }))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor={`${formId}-date`} className={LABEL}>
                Date <span className="text-error">*</span>
              </label>
              <div className="relative">
                <input
                  id={`${formId}-date`}
                  type="date"
                  value={values.date}
                  onChange={(event) => setField('date', event.target.value)}
                  aria-invalid={Boolean(errors.date)}
                  aria-describedby={errors.date ? `${formId}-date-error` : undefined}
                  className={`${INPUT} dt-datetime-input ${errors.date ? INPUT_ERROR : ''}`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center text-on-surface-variant"
                >
                  <CalendarIcon />
                </span>
              </div>
              {errors.date ? (
                <p id={`${formId}-date-error`} className={FIELD_ERROR}>
                  {errors.date}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor={`${formId}-start`} className={LABEL}>
                Start time
              </label>
              <div className="relative">
                <input
                  id={`${formId}-start`}
                  type="time"
                  value={values.startTime}
                  onChange={(event) => setField('startTime', event.target.value)}
                  className={`${INPUT} dt-datetime-input`}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center text-on-surface-variant"
                >
                  <ClockIcon />
                </span>
              </div>
            </div>
            <div>
              <label htmlFor={`${formId}-duration`} className={LABEL}>
                Est. duration
              </label>
              <Select
                id={`${formId}-duration`}
                value={values.durationMin}
                onChange={(value) => setField('durationMin', Number(value))}
                invalid={Boolean(errors.durationMin)}
                aria-describedby={errors.durationMin ? `${formId}-duration-error` : undefined}
                options={durationChoices.map((minutes) => ({
                  value: minutes,
                  label: formatDuration(minutes),
                }))}
              />
              {errors.durationMin ? (
                <p id={`${formId}-duration-error`} className={FIELD_ERROR}>
                  {errors.durationMin}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label htmlFor={`${formId}-notes`} className={LABEL}>
              Notes
            </label>
            <textarea
              id={`${formId}-notes`}
              rows={2}
              maxLength={1000}
              placeholder="Optional context or links..."
              value={values.notes}
              onChange={(event) => setField('notes', event.target.value)}
              className={`${INPUT} resize-y`}
            />
          </div>
        </div>

        <footer className="flex items-center justify-end gap-3 border-t border-outline-variant px-6 py-4">
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>
            Cancel
          </button>
          <button type="submit" className={BTN_PRIMARY}>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check
            </span>
            {isEditing ? 'Save Changes' : 'Save Goal'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
