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
      className="pointer-events-auto flex w-80 items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-lg"
    >
      <span className="min-w-0 flex-1">{error.message}</span>
      <button
        type="button"
        aria-label="Dismiss error"
        onClick={() => dispatch(errorDismissed(error.id))}
        className="shrink-0 rounded px-1 text-rose-500 transition hover:bg-rose-100 hover:text-rose-700"
      >
        ×
      </button>
    </div>
  );
}

/** Bottom-left stack of API failures that no screen handled inline. */
export function GlobalErrorToasts() {
  const errors = useAppSelector((state) => state.ui.errors);

  if (errors.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-6 left-6 z-[70] flex flex-col gap-2">
      {errors.map((error) => (
        <ErrorToast key={error.id} error={error} />
      ))}
    </div>
  );
}
