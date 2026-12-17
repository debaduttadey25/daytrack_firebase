import { useEffect, useRef } from 'react';
import { classNames } from '../../lib/dateUtils';

/**
 * Accessible native <dialog> wrapper. Uses showModal() for built-in focus
 * trapping, inert background content, and Escape handling.
 */
export default function Modal({
  open = true,
  onClose,
  labelledBy,
  role = 'dialog',
  className = '',
  children,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') dialog.showModal();
        else dialog.setAttribute('open', '');
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const handleCancel = (event) => {
      event.preventDefault();
      onClose?.();
    };

    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      role={role}
      aria-modal="true"
      aria-labelledby={labelledBy}
      className={classNames(
        'dt-dialog m-auto w-[calc(100vw-2rem)] rounded-lg border border-outline-variant bg-surface-container p-0 text-on-surface shadow-2xl',
        className,
      )}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose?.();
      }}
    >
      {children}
    </dialog>
  );
}
