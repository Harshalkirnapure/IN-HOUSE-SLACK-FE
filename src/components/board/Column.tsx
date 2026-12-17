import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import clsx from 'clsx';
import { Inbox, Plus, SearchX } from 'lucide-react';

import type { Column as BoardColumn, Task } from '@teamflow/shared';

import { SortableTaskCard } from './SortableTaskCard';

interface ColumnProps {
  column: BoardColumn;
  tasks: Task[];
  /** True while a search or filter is on, so an empty column can say why. */
  filtered?: boolean;
  onNewTask: (columnId: string) => void;
  onOpenTask: (taskId: string) => void;
}

export function Column({ column, tasks, filtered = false, onNewTask, onOpenTask }: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: column._id,
    data: { type: 'column' },
  });

  return (
    <section
      ref={setNodeRef}
      className={clsx(
        'flex w-[85vw] max-w-xs shrink-0 snap-start flex-col rounded-xl border p-3 transition-all duration-200 sm:w-72',
        isOver
          ? 'border-brand-300 bg-brand-50 ring-2 ring-brand-200'
          : 'border-slate-200 bg-slate-100/70',
      )}
    >
      <header className="mb-3 flex items-center justify-between gap-2 px-1">
        <h2 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-700">
          <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
          <span className="truncate">{column.title}</span>
          <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 shadow-sm">
            {tasks.length}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => onNewTask(column._id)}
          aria-label={`Add task to ${column.title}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-all duration-200 hover:bg-white hover:text-brand-600 active:bg-slate-200 md:h-8 md:w-8"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </header>

      <SortableContext items={tasks.map((task) => task._id)} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-[64px] flex-col gap-2">
          {tasks.length === 0 ? (
            filtered ? (
              <div className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center">
                <SearchX className="h-5 w-5 text-slate-400" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-500">No matches here</p>
                <p className="text-[11px] text-slate-400">Clear the filters to see all tasks.</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center">
                <Inbox className="h-5 w-5 text-slate-400" aria-hidden="true" />
                <p className="text-xs font-medium text-slate-500">No tasks yet</p>
                <p className="text-[11px] text-slate-400">Drop one here or add a new task.</p>
              </div>
            )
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
        className="mt-2 flex min-h-[44px] w-full items-center gap-2 rounded-lg px-2 text-left text-xs font-medium text-slate-500 transition-all duration-200 hover:bg-white hover:text-slate-800"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        Add task
      </button>
    </section>
  );
}
