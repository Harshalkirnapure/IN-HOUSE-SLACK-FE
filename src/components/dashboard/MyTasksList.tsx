import type { Priority } from '@teamflow/shared';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

import { Badge } from '../ui/Badge';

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
      <p className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center text-sm text-slate-500">
        Nothing is assigned to you yet.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      {items.map((item) => (
        <li key={item.taskId}>
          <Link
            to={`/projects/${item.projectId}?task=${item.taskId}`}
            className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-slate-50"
          >
            <span className="min-w-0">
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
              <span className="mt-0.5 block text-xs text-slate-500">{item.projectName}</span>
            </span>

            <span className="flex shrink-0 items-center gap-2">
              <Badge tone={item.priority}>{item.priority}</Badge>
              {item.dueDate ? (
                <span
                  className={
                    item.overdue ? 'text-xs font-medium text-rose-600' : 'text-xs text-slate-500'
                  }
                >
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
