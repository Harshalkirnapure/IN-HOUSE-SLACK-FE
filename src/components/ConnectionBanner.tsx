import { Loader2, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useAppSelector } from '../app/hooks';
import { getSocket } from '../lib/socket';

/** A short blip or the first connect must not flash the banner. */
const SHOW_DELAY_MS = 1_200;

/**
 * Tells the user that live updates stopped, instead of leaving a board that
 * looks live but no longer changes. The board refetch on reconnect lives in the
 * socket middleware, which re-joins the project and reloads it from REST.
 */
export function ConnectionBanner() {
  const status = useAppSelector((state) => state.auth.status);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (status !== 'authenticated') {
      setPaused(false);
      return;
    }

    const socket = getSocket();
    let timer: number | undefined;

    const showSoon = (): void => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setPaused(true), SHOW_DELAY_MS);
    };

    const hide = (): void => {
      window.clearTimeout(timer);
      setPaused(false);
    };

    if (!socket.connected) showSoon();

    socket.on('disconnect', showSoon);
    socket.on('connect_error', showSoon);
    socket.on('connect', hide);

    return () => {
      window.clearTimeout(timer);
      socket.off('disconnect', showSoon);
      socket.off('connect_error', showSoon);
      socket.off('connect', hide);
    };
  }, [status]);

  if (!paused) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-16 z-30 border-b border-amber-200 bg-amber-50 animate-fade-in"
    >
      <div className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-2 text-xs font-medium text-amber-900 md:px-6 2xl:max-w-screen-2xl 2xl:px-10">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center">
          <WifiOff className="h-3.5 w-3.5 md:hidden" aria-hidden="true" />
          <Loader2 className="hidden h-4 w-4 animate-spin md:block" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          Live updates paused — reconnecting…
          <span className="ml-1.5 hidden text-amber-700 sm:inline">
            The board reloads when the link returns.
          </span>
        </span>
      </div>
    </div>
  );
}
