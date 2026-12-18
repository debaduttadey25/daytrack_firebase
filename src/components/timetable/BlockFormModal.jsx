import { useId, useState } from 'react';
import Modal from '../ui/Modal';
import Select from '../ui/Select';
import { BLOCK_CATEGORIES, DURATION_OPTIONS } from '../../lib/constants';
import {
  formatBlockLength,
  formatDuration,
  formatTime12,
  minutesToTime,
} from '../../lib/dateUtils';
import { validateBlockWindow } from '../../lib/metrics';
import {
  BTN_PRIMARY,
  BTN_SECONDARY,
  FIELD_ERROR,
  INPUT,
  INPUT_ERROR,
  LABEL,
} from '../../lib/ui';

const START_OPTIONS = Array.from({ length: 38 }, (_, index) => minutesToTime(300 + index * 30));

function buildDurationChoices(current) {
  const values = new Set(DURATION_OPTIONS);
  if (Number.isFinite(current) && current > 0) values.add(current);
  return [...values].sort((a, b) => a - b);
}

export default function BlockFormModal({
  block = null,
  defaultStartTime = '09:00',
  onSubmit,
  onClose,
}) {
  const formId = useId();
  const isEditing = Boolean(block);

  const [values, setValues] = useState({
    title: block?.title || '',
    category: block?.category || 'Deep Work',
    startTime: block?.startTime || defaultStartTime,
    durationMin: Number(block?.durationMin) || 60,
    notes: block?.notes || '',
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

    if (!title) nextErrors.title = 'Enter an activity title.';
    else if (title.length > 120) nextErrors.title = 'Keep the title under 120 characters.';

    const durationMin = Number(values.durationMin);
    const windowError = validateBlockWindow(values.startTime, durationMin);
    if (windowError) nextErrors.time = windowError;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    try {
      onSubmit({
        title,
        category: values.category,
        startTime: values.startTime,
        durationMin,
        notes: values.notes.trim(),
      });
    } catch (error) {
      setFormError(
        error?.message || 'Could not save this block. Check the time window and try again.',
      );
    }
  };

  const headingId = `${formId}-heading`;
  const durationChoices = buildDurationChoices(values.durationMin);
  const endPreview = formatTime12(
    Number(values.startTime.slice(0, 2)) * 60 + Number(values.startTime.slice(3)) + (Number(values.durationMin) || 0),
  );

  return (
    <Modal open onClose={onClose} labelledBy={headingId} className="max-w-md">
      <form noValidate onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-outline-variant/80 bg-surface-container-lowest/50 px-6 pb-4 pt-6">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="dt-icon-tile mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary/15 text-primary"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[21px]">
                {isEditing ? 'edit_calendar' : 'calendar_add_on'}
              </span>
            </span>
            <div className="min-w-0">
              <h2 id={headingId} className="font-headline text-title-lg text-on-surface">
                {isEditing ? 'Edit Time Block' : 'Add Time Block'}
              </h2>
              <p className="mt-1 font-body text-body-sm text-on-surface-variant">
                Assign an activity and category to a time slot.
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
              Activity title <span className="text-error">*</span>
            </label>
            <input
              id={`${formId}-title`}
              type="text"
              autoFocus
              required
              maxLength={120}
              placeholder="e.g., Code Review"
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${formId}-start`} className={LABEL}>
                Start time <span className="text-error">*</span>
              </label>
              <Select
                id={`${formId}-start`}
                value={values.startTime}
                onChange={(value) => setField('startTime', value)}
                invalid={Boolean(errors.time)}
                aria-describedby={errors.time ? `${formId}-time-error` : undefined}
                options={[
                  ...(!START_OPTIONS.includes(values.startTime)
                    ? [{ value: values.startTime, label: formatTime12(values.startTime) }]
                    : []),
                  ...START_OPTIONS.map((time) => ({ value: time, label: formatTime12(time) })),
                ]}
              />
            </div>
            <div>
              <label htmlFor={`${formId}-duration`} className={LABEL}>
                Duration
              </label>
              <Select
                id={`${formId}-duration`}
                value={values.durationMin}
                onChange={(value) => setField('durationMin', Number(value))}
                invalid={Boolean(errors.time)}
                options={durationChoices.map((minutes) => ({
                  value: minutes,
                  label: `${formatBlockLength(minutes)} (${formatDuration(minutes)})`,
                }))}
              />
            </div>
          </div>

          {errors.time ? (
            <p id={`${formId}-time-error`} className={`${FIELD_ERROR} -mt-2`} role="alert">
              {errors.time}
            </p>
          ) : (
            <p className="-mt-2 inline-flex items-center gap-1.5 font-body text-body-sm text-on-surface-variant">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                schedule
              </span>
              Ends at {endPreview}
            </p>
          )}

          <div>
            <label htmlFor={`${formId}-category`} className={LABEL}>
              Category
            </label>
            <Select
              id={`${formId}-category`}
              value={values.category}
              onChange={(value) => setField('category', value)}
              options={BLOCK_CATEGORIES.map((category) => ({ value: category, label: category }))}
            />
          </div>

          <div>
            <label htmlFor={`${formId}-notes`} className={LABEL}>
              Notes
            </label>
            <textarea
              id={`${formId}-notes`}
              rows={2}
              maxLength={1000}
              placeholder="Optional context, links, or success criteria..."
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
            {isEditing ? 'Save Changes' : 'Save Block'}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
