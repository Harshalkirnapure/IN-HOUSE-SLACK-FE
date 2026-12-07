import { LayoutDashboard, Users, Zap } from 'lucide-react';
import type { ReactNode } from 'react';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: LayoutDashboard,
    title: 'One board per project',
    copy: 'Drag tasks across columns; everyone sees it instantly.',
  },
  {
    icon: Zap,
    title: 'Fast capture',
    copy: 'Press Ctrl/⌘ K anywhere to turn a sentence into a task.',
  },
  {
    icon: Users,
    title: 'Built for small teams',
    copy: 'Roles, presence and activity, without the overhead.',
  },
];

/** Split layout: brand panel on desktop, single card on phones. */
export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <main className="relative flex min-h-full items-center justify-center overflow-hidden bg-slate-50 px-4 py-8 sm:px-6 lg:py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-brand-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 h-80 w-80 rounded-full bg-emerald-200/30 blur-3xl"
      />

      <div className="relative grid w-full max-w-5xl gap-8 lg:grid-cols-2 lg:items-center lg:gap-14">
        <section className="hidden lg:block">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-base font-bold text-white shadow-sm">
              T
            </span>
            <span className="text-base font-semibold tracking-tight text-slate-900">TeamFlow</span>
          </div>

          <h2 className="mt-8 text-3xl font-semibold leading-tight tracking-tight text-slate-900 2xl:text-4xl">
            Where your team&apos;s work comes together.
          </h2>
          <p className="mt-3 max-w-md text-base text-slate-600">
            Boards, assignments and activity in one calm place — so stand-ups stay short.
          </p>

          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, copy }) => (
              <li key={itemTitle} className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-brand-100 bg-white text-brand-600 shadow-sm">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{itemTitle}</span>
                  <span className="block text-sm text-slate-500">{copy}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-8 2xl:p-10">
          <div className="mb-6 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-sm font-bold text-white shadow-sm">
              T
            </span>
            <span className="text-sm font-semibold tracking-tight text-slate-900">TeamFlow</span>
          </div>

          <header className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
          </header>

          {children}
        </section>
      </div>
    </main>
  );
}
