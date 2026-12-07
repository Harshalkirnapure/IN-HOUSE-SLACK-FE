import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  /** Id of the heading inside, for `aria-labelledby`. */
  labelledBy: string;
  onClose: () => void;
  /** Panel width class; the shell itself owns everything else. */
  maxWidth?: string;
  children: ReactNode;
}

/**
 * Dialog shell: full-screen sheet on phones, centred card from md up.
 * Keeps Escape-to-close and dialog semantics; adds a tap target for closing.
 */
export function Modal({ labelledBy, onClose, maxWidth = 'max-w-md', children }: ModalProps) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-900/50 backdrop-blur-sm md:items-start md:overflow-y-auto md:p-6 md:pt-16">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`relative flex h-[100dvh] w-full flex-col overflow-y-auto bg-white p-5 shadow-2xl animate-slide-up md:h-auto md:max-h-[calc(100vh-8rem)] md:rounded-2xl md:border md:border-slate-200 md:p-6 ${maxWidth}`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full text-slate-500 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900 md:right-4 md:top-4"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {children}
      </div>
    </div>
  );
}
