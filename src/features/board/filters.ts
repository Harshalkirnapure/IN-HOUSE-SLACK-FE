import type { Priority, Task } from '@teamflow/shared';

export type DueFilter = 'any' | 'overdue' | 'week' | 'none';

export interface BoardFilter {
  query: string;
  /** A user id, `UNASSIGNED`, or '' for anyone. */
  assigneeId: string;
  /** '' for any priority. */
  priority: '' | Priority;
  due: DueFilter;
}

/** Assignee option that matches tasks nobody owns. */
export const UNASSIGNED = 'unassigned';

export const EMPTY_FILTER: BoardFilter = {
  query: '',
  assigneeId: '',
  priority: '',
  due: 'any',
};

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export function isFilterActive(filter: BoardFilter): boolean {
  return (
    filter.query.trim() !== '' ||
    filter.assigneeId !== '' ||
    filter.priority !== '' ||
    filter.due !== 'any'
  );
}

/** Title, label or assignee name, so a name typed into the box finds their work. */
function matchesQuery(task: Task, query: string): boolean {
  return (
    task.title.toLowerCase().includes(query) ||
    task.labels.some((label) => label.toLowerCase().includes(query)) ||
    task.assignees.some((assignee) => assignee.name.toLowerCase().includes(query))
  );
}

/**
 * Pure, client-side view of the board: the server still returns every task, and
 * nothing here changes what the board sends back on a move.
 */
export function filterTasks(tasks: Task[], filter: BoardFilter, now = Date.now()): Task[] {
  if (!isFilterActive(filter)) return tasks;

  const query = filter.query.trim().toLowerCase();
  const weekEnd = now + WEEK_MS;

  return tasks.filter((task) => {
    if (query && !matchesQuery(task, query)) return false;

    if (filter.assigneeId === UNASSIGNED) {
      if (task.assignees.length > 0) return false;
    } else if (
      filter.assigneeId &&
      !task.assignees.some((assignee) => assignee._id === filter.assigneeId)
    ) {
      return false;
    }

    if (filter.priority && task.priority !== filter.priority) return false;

    if (filter.due !== 'any') {
      const due = task.dueDate ? new Date(task.dueDate).getTime() : null;

      if (filter.due === 'none') {
        if (due !== null) return false;
      } else if (filter.due === 'overdue') {
        if (due === null || due >= now) return false;
      } else if (due === null || due < now || due > weekEnd) {
        return false;
      }
    }

    return true;
  });
}
