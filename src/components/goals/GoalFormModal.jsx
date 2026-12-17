import { useId, useState } from 'react';
import DatePicker from '../ui/DatePicker';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import TimePicker from '../ui/TimePicker';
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
    <Modal open onClose={onClose} labelledBy={titleId} className="max-w-xl">
      <form noValidate onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-outline-variant/80 bg-surface-container-lowest/50 px-6 pb-4 pt-6">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="dt-icon-tile mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary/15 text-primary"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[21px]">
                {isEditing ? 'edit' : 'flag'}
              </span>
            </span>
            <div className="min-w-0">
              <h2 id={titleId} className="font-headline text-title-lg text-on-surface">
                {isEditing ? 'Edit Goal' : 'Add New Goal'}
              </h2>
              <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                {isEditing
                  ? 'Update the outcome, timing, or context for this goal.'
                  : 'Plan a measurable goal with category, priority, and time block.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-outline-variant/80 bg-surface-container-high/70 text-on-surface-variant transition-colors hover:text-on-surface"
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
              className="flex items-start gap-2 rounded-[12px] border border-error/30 bg-error/10 px-3.5 py-2.5 font-body text-body-sm text-error"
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
              <DatePicker
                id={`${formId}-date`}
                value={values.date}
                onChange={(value) => setField('date', value)}
                invalid={Boolean(errors.date)}
                aria-describedby={errors.date ? `${formId}-date-error` : undefined}
              />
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
              <TimePicker
                id={`${formId}-start`}
                value={values.startTime}
                onChange={(value) => setField('startTime', value)}
              />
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

        <footer className="flex items-center justify-end gap-3 border-t border-outline-variant/80 bg-surface-container-lowest/40 px-6 py-4">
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
