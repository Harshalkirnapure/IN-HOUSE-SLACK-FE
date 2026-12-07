import { format } from 'date-fns';
import clsx from 'clsx';
import { AlertCircle, CalendarDays } from 'lucide-react';
import { memo } from 'react';

import type { Priority } from '@teamflow/shared';

import { Avatar } from '../ui/Avatar';
import { Badge } from '../ui/Badge';

/**
 * Presentational card. Props are primitives so React.memo can skip re-renders
 * while dragging (arrays/objects would change identity every render).
 */
export interface TaskCardProps {
  id: string;
  title: string;
  priority: Priority;
  dueDate: string | null;
  assigneeNames: string;
  labels: string;
  isOverlay?: boolean;
}

export const TaskCard = memo(function TaskCard({
  title,
  priority,
  dueDate,
  assigneeNames,
  labels,
  isOverlay = false,
}: TaskCardProps) {
  const names = assigneeNames ? assigneeNames.split(',') : [];
  const labelList = labels ? labels.split(',') : [];
  const due = dueDate ? new Date(dueDate) : null;
  const overdue = due ? due.getTime() < Date.now() : false;

  return (
    <div
      className={clsx(
        'rounded-xl border bg-white p-3 md:p-3.5',
        isOverlay
          ? 'w-[85vw] max-w-xs rotate-2 cursor-grabbing border-brand-300 shadow-card-hover sm:w-72'
          : 'border-slate-200 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card-hover',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 min-w-0 flex-1 text-sm font-medium leading-5 text-slate-900">
          {title}
        </p>
        <Badge tone={priority} className="shrink-0">
          {priority}
        </Badge>
      </div>

      {labelList.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {labelList.slice(0, 3).map((label) => (
            <Badge key={label} tone="neutral">
              {label}
            </Badge>
          ))}
          {labelList.length > 3 ? (
            <span className="text-[11px] font-medium text-slate-400">+{labelList.length - 3}</span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="flex -space-x-1.5">
          {names.slice(0, 4).map((name) => (
            <Avatar key={name} name={name} size="sm" />
          ))}
        </div>

        {due ? (
          <span
            className={clsx(
              'inline-flex shrink-0 items-center gap-1 text-xs font-medium',
              overdue ? 'text-rose-600' : 'text-slate-500',
            )}
          >
            {overdue ? (
              <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {format(due, 'MMM d')}
          </span>
        ) : null}
      </div>
    </div>
  );
});
