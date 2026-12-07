import { AlertTriangle, X } from 'lucide-react';
import { useEffect } from 'react';

import { useAppDispatch, useAppSelector } from '../app/hooks';
import { errorDismissed, type GlobalError } from '../features/ui/uiSlice';

function ErrorToast({ error }: { error: GlobalError }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const timer = window.setTimeout(() => dispatch(errorDismissed(error.id)), 6_000);
    return () => window.clearTimeout(timer);
  }, [dispatch, error.id]);

  return (
    <div
      role="alert"
      className="pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-rose-200 bg-white p-3 text-sm text-rose-900 shadow-card-hover animate-slide-up"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 break-words pt-1.5">{error.message}</span>
      <button
        type="button"
        aria-label="Dismiss error"
        onClick={() => dispatch(errorDismissed(error.id))}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-500 transition-all duration-200 hover:bg-rose-50 hover:text-rose-700"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Bottom-left stack of API failures that no screen handled inline. */
export function GlobalErrorToasts() {
  const errors = useAppSelector((state) => state.ui.errors);

  if (errors.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 left-4 z-[70] flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 md:bottom-6 md:left-6">
      {errors.map((error) => (
        <ErrorToast key={error.id} error={error} />
      ))}
    </div>
  );
}
