import type { ReactNode } from 'react';

import { CommandBar } from './CommandBar';
import { ConnectionBanner } from './ConnectionBanner';
import { GlobalErrorToasts } from './GlobalErrorToasts';
import { TopBar } from './TopBar';

/** App shell: sticky header, fluid container, global overlays. */
export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col overflow-x-hidden bg-slate-50">
      <TopBar />
      <ConnectionBanner />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 md:py-8 2xl:max-w-screen-2xl 2xl:px-10 2xl:py-10">
        {children}
      </main>
      <CommandBar />
      <GlobalErrorToasts />
    </div>
  );
}
