import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';

export interface StatCardProps {
  label: string;
  value: number;
  hint?: string;
  tone?: 'default' | 'danger' | 'success';
  icon?: LucideIcon;
}

const TONES: Record<NonNullable<StatCardProps['tone']>, { value: string; chip: string }> = {
  default: { value: 'text-slate-900', chip: 'bg-slate-100 text-slate-600' },
  danger: { value: 'text-rose-600', chip: 'bg-rose-50 text-rose-600' },
  success: { value: 'text-emerald-600', chip: 'bg-emerald-50 text-emerald-600' },
};

export function StatCard({ label, value, hint, tone = 'default', icon: Icon }: StatCardProps) {
  const palette = TONES[tone];

  return (
    <div className="card flex items-start justify-between gap-3 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover md:p-6">
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-slate-500">
          {label}
        </p>
        <p
          className={clsx('mt-1.5 text-2xl font-semibold tabular-nums 2xl:text-3xl', palette.value)}
        >
          {value}
        </p>
        {hint ? <p className="mt-0.5 truncate text-xs text-slate-400">{hint}</p> : null}
      </div>

      {Icon ? (
        <span
          className={clsx(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            palette.chip,
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
    </div>
  );
}
