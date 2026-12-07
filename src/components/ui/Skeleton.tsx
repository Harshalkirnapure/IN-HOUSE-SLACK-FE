import clsx from 'clsx';

/** Bare shimmering block; every other skeleton is built from this. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={clsx('animate-pulse rounded-lg bg-slate-200/80', className)}
    />
  );
}

/** A placeholder paragraph. */
export function SkeletonLines({ lines = 2, className }: { lines?: number; className?: string }) {
  return (
    <div className={clsx('space-y-2', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <div
          key={index}
          className={clsx(
            'h-3 animate-pulse rounded bg-slate-200/80',
            index === lines - 1 ? 'w-2/3' : 'w-full',
          )}
        />
      ))}
    </div>
  );
}

/** Matches the shape of a project / board-health card. */
export function SkeletonCard() {
  return (
    <div className="card p-4 md:p-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-3.5 w-1/2" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <SkeletonLines className="mt-4" lines={2} />
    </div>
  );
}

/** Row list used by "my tasks" and notification-style panels. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="card divide-y divide-slate-100 overflow-hidden">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 p-4">
          <Skeleton className="h-9 w-9 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Three empty kanban columns for the board loading state. */
export function BoardSkeleton() {
  return (
    <div className="flex gap-3 overflow-hidden md:gap-4">
      {Array.from({ length: 3 }).map((_, column) => (
        <div
          key={column}
          className="w-[85vw] max-w-xs shrink-0 rounded-xl bg-slate-100/80 p-3 sm:w-72"
        >
          <div className="mb-3 flex items-center justify-between px-1">
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-6 w-6 rounded-md" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, card) => (
              <div key={card} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="mt-2 h-3 w-2/3" />
                <div className="mt-3 flex items-center justify-between">
                  <Skeleton className="h-7 w-7 rounded-full" />
                  <Skeleton className="h-3 w-12" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
