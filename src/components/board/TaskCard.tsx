import { format } from 'date-fns';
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

  return (
    <div
      className={
        isOverlay
          ? 'w-72 rotate-1 cursor-grabbing rounded-lg border border-brand-300 bg-white p-3 shadow-xl'
          : 'rounded-lg border border-slate-200 bg-white p-3 shadow-sm transition hover:border-brand-300 hover:shadow'
      }
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-5 text-slate-900">{title}</p>
        <Badge tone={priority}>{priority}</Badge>
      </div>

      {labelList.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-1">
          {labelList.map((label) => (
            <Badge key={label} tone="neutral">
              {label}
            </Badge>
          ))}
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between">
        <div className="flex -space-x-1.5">
          {names.map((name) => (
            <Avatar key={name} name={name} size="sm" />
          ))}
        </div>
        {due ? <span className="text-xs text-slate-500">{format(due, 'MMM d')}</span> : null}
      </div>
    </div>
  );
});
