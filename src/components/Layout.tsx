import type { ReactNode } from 'react';

import { CommandBar } from './CommandBar';
import { GlobalErrorToasts } from './GlobalErrorToasts';
import { TopBar } from './TopBar';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-full bg-slate-50">
      <TopBar />
      <main className="mx-auto max-w-7xl px-6 py-8">{children}</main>
      <CommandBar />
      <GlobalErrorToasts />
    </div>
  );
}
