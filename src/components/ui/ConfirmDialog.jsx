import { useId } from 'react';
import Modal from './Modal';
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY } from '../../lib/ui';
import { classNames } from '../../lib/dateUtils';

export default function ConfirmDialog({
  open = true,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  icon = 'delete',
  onConfirm,
  onCancel,
}) {
  const titleId = useId();
  const isDanger = tone === 'danger';

  return (
    <Modal open={open} onClose={onCancel} labelledBy={titleId} role="alertdialog" className="max-w-md">
      <div className="p-6">
        <header className="flex items-start gap-3 pb-3">
          <span
            className={classNames(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border',
              isDanger
                ? 'border-error/30 bg-error/15 text-error'
                : 'border-primary/30 bg-primary/15 text-primary',
            )}
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-[20px]">{icon}</span>
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-headline text-title-lg text-on-surface">
              {title}
            </h2>
            <div className="mt-1.5 font-body text-body-md text-on-surface-variant">{description}</div>
          </div>
        </header>
        <footer className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-outline-variant pt-4">
          <button type="button" className={BTN_SECONDARY} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={isDanger ? BTN_DANGER : BTN_PRIMARY}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </footer>
      </div>
    </Modal>
  );
}
