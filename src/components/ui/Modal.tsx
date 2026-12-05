import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  /** Id of the heading inside, for `aria-labelledby`. */
  labelledBy: string;
  onClose: () => void;
  /** Panel width class; the shell itself owns everything else. */
  maxWidth?: string;
  children: ReactNode;
}

/** Centred dialog shell: overlay, panel, Escape-to-close, dialog semantics. */
export function Modal({ labelledBy, onClose, maxWidth = 'max-w-md', children }: ModalProps) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-16">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`w-full ${maxWidth} rounded-2xl border border-slate-200 bg-white p-6 shadow-xl`}
      >
        {children}
      </div>
    </div>
  );
}
