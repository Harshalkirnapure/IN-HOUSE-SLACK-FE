import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import clsx from 'clsx';

import type { Column as BoardColumn, Task } from '@teamflow/shared';

import { SortableTaskCard } from './SortableTaskCard';

interface ColumnProps {
  column: BoardColumn;
  tasks: Task[];
  onNewTask: (columnId: string) => void;
  onOpenTask: (taskId: string) => void;
}

export function Column({ column, tasks, onNewTask, onOpenTask }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: column._id,
    data: { type: 'column' },
  });

  return (
    <section
      ref={setNodeRef}
      className={clsx(
        'flex w-72 shrink-0 flex-col rounded-xl p-3 transition-colors',
        isOver ? 'bg-brand-50 ring-2 ring-brand-200' : 'bg-slate-100/80',
      )}
    >
      <header className="mb-3 flex items-center justify-between px-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          {column.title}
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500">
            {tasks.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => onNewTask(column._id)}
          aria-label={`Add task to ${column.title}`}
          className="rounded-md px-2 py-1 text-lg leading-none text-slate-500 transition hover:bg-white hover:text-brand-600"
        >
          +
        </button>
      </header>

      <SortableContext items={tasks.map((task) => task._id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-[64px] flex-col gap-2">
          {tasks.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-xs text-slate-500">
              No tasks yet
            </p>
          ) : (
            tasks.map((task) => (
              <SortableTaskCard
                key={task._id}
                id={task._id}
                title={task.title}
                priority={task.priority}
                dueDate={task.dueDate ?? null}
                assigneeNames={task.assignees.map((assignee) => assignee.name).join(',')}
                labels={task.labels.join(',')}
                onOpen={onOpenTask}
              />
            ))
          )}
        </div>
      </SortableContext>

      <button
        type="button"
        onClick={() => onNewTask(column._id)}
        className="mt-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-500 transition hover:bg-white hover:text-slate-700"
      >
        + Add task
      </button>
    </section>
  );
}
