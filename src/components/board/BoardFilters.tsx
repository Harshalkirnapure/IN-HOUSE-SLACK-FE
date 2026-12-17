import { PRIORITIES, type Project } from '@teamflow/shared';
import { Search, X } from 'lucide-react';

import {
  isFilterActive,
  UNASSIGNED,
  type BoardFilter,
  type DueFilter,
} from '../../features/board/filters';
import { controlClass } from '../ui/Input';

const DUE_OPTIONS: { value: DueFilter; label: string }[] = [
  { value: 'any', label: 'Due date' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'week', label: 'This week' },
  { value: 'none', label: 'No date' },
];

interface BoardFiltersProps {
  project: Project;
  filter: BoardFilter;
  onChange: (filter: BoardFilter) => void;
  shown: number;
  total: number;
}

/** Client-side search and filters: the board data itself is untouched. */
export function BoardFilters({ project, filter, onChange, shown, total }: BoardFiltersProps) {
  const active = isFilterActive(filter);

  return (
    <div className="mb-4 space-y-2 md:mb-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filter.query}
            onChange={(event) => onChange({ ...filter, query: event.target.value })}
            placeholder="Search tasks, labels or people…"
            aria-label="Search tasks"
            className={`${controlClass} pl-9 pr-9`}
          />
          {filter.query ? (
            <button
              type="button"
              onClick={() => onChange({ ...filter, query: '' })}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors duration-200 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <select
            value={filter.assigneeId}
            onChange={(event) => onChange({ ...filter, assigneeId: event.target.value })}
            aria-label="Filter by assignee"
            className={`${controlClass} col-span-2 truncate sm:col-span-1`}
          >
            <option value="">Anyone</option>
            <option value={UNASSIGNED}>Unassigned</option>
            {project.members.map(({ user }) => (
              <option key={user._id} value={user._id}>
                {user.name}
              </option>
            ))}
          </select>

          <select
            value={filter.priority}
            onChange={(event) =>
              onChange({ ...filter, priority: event.target.value as BoardFilter['priority'] })
            }
            aria-label="Filter by priority"
            className={`${controlClass} truncate`}
          >
            <option value="">Any priority</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority[0]?.toUpperCase()}
                {priority.slice(1)}
              </option>
            ))}
          </select>

          <select
            value={filter.due}
            onChange={(event) => onChange({ ...filter, due: event.target.value as DueFilter })}
            aria-label="Filter by due date"
            className={`${controlClass} truncate`}
          >
            {DUE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {active ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-1">
          <p aria-live="polite" className="text-xs font-medium text-slate-600">
            Showing {shown} of {total} {total === 1 ? 'task' : 'tasks'}
          </p>
          <button
            type="button"
            onClick={() => onChange({ query: '', assigneeId: '', priority: '', due: 'any' })}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-brand-700 transition-colors duration-200 hover:bg-brand-50"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        </div>
      ) : null}
    </div>
  );
}
