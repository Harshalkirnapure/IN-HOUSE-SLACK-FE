import type { Priority } from '@teamflow/shared';
import { format } from 'date-fns';
import { CalendarDays, ListChecks } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Badge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';

export interface MyTaskItem {
  taskId: string;
  title: string;
  projectId: string;
  projectName: string;
  dueDate: string | null;
  priority: Priority;
  done: boolean;
  overdue: boolean;
}

export function MyTasksList({ items }: { items: MyTaskItem[] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        icon={ListChecks}
        title="Nothing is assigned to you yet"
        description="Tasks assigned to you across every project will appear here."
        action={
          <Link
            to="/"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm transition-all duration-200 hover:border-slate-400 hover:bg-slate-50 sm:w-auto"
          >
            Browse projects
          </Link>
        }
      />
    );
  }

  return (
    <ul className="card divide-y divide-slate-100 overflow-hidden">
      {items.map((item) => (
        <li key={item.taskId} className="min-w-0">
          <Link
            to={`/projects/${item.projectId}?task=${item.taskId}`}
            className="flex flex-col gap-2 px-4 py-3 transition-all duration-200 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between md:px-6"
          >
            <span className="min-w-0 flex-1">
              <span
                className={
                  item.overdue
                    ? 'block truncate text-sm font-medium text-rose-600'
                    : item.done
                      ? 'block truncate text-sm text-slate-400 line-through'
                      : 'block truncate text-sm font-medium text-slate-900'
                }
              >
                {item.title}
              </span>
              <span className="mt-0.5 block truncate text-xs text-slate-500">
                {item.projectName}
              </span>
            </span>

            <span className="flex shrink-0 items-center gap-2">
              <Badge tone={item.priority}>{item.priority}</Badge>
              {item.dueDate ? (
                <span
                  className={
                    item.overdue
                      ? 'inline-flex items-center gap-1 text-xs font-medium text-rose-600'
                      : 'inline-flex items-center gap-1 text-xs text-slate-500'
                  }
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {format(new Date(item.dueDate), 'MMM d')}
                </span>
              ) : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
