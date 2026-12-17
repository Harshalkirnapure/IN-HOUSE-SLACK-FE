import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import type { Project, Task } from '@teamflow/shared';
import { CheckCircle2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { clearToast, moveTask, selectAllTasks } from '../../features/board/boardSlice';
import {
  EMPTY_FILTER,
  filterTasks,
  isFilterActive,
  type BoardFilter,
} from '../../features/board/filters';
import { BoardFilters } from './BoardFilters';
import { Column } from './Column';
import { TaskCard } from './TaskCard';
import { TaskModal } from './TaskModal';

type ModalState = { taskId: string } | { columnId: string } | null;

export function Board({
  project,
  initialTaskId = null,
}: {
  project: Project;
  initialTaskId?: string | null;
}) {
  const dispatch = useAppDispatch();
  const columns = useAppSelector((state) => state.board.columns);
  const tasks = useAppSelector(selectAllTasks);
  const taskEntities = useAppSelector((state) => state.board.tasks.entities);
  const toast = useAppSelector((state) => state.board.toast);

  const [modal, setModal] = useState<ModalState>(initialTaskId ? { taskId: initialTaskId } : null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [filter, setFilter] = useState<BoardFilter>(EMPTY_FILTER);
  const justDragged = useRef(false);

  // Deep link from a notification: open the task once it is in the store.
  useEffect(() => {
    if (initialTaskId) setModal({ taskId: initialTaskId });
  }, [initialTaskId]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  // Drag maths always read the whole board, so hiding cards never changes a rank.
  const tasksByColumn = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const column of columns) map.set(column._id, []);
    for (const task of tasks) map.get(task.column)?.push(task);
    return map;
  }, [columns, tasks]);

  const visibleTasks = useMemo(() => filterTasks(tasks, filter), [filter, tasks]);

  const visibleByColumn = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const column of columns) map.set(column._id, []);
    for (const task of visibleTasks) map.get(task.column)?.push(task);
    return map;
  }, [columns, visibleTasks]);

  const filtering = isFilterActive(filter);

  const openTask = useCallback((taskId: string) => {
    // A drop also fires a click; don't open the modal right after a drag.
    if (justDragged.current) return;
    setModal({ taskId });
  }, []);

  const openNewTask = useCallback((columnId: string) => setModal({ columnId }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => dispatch(clearToast()), 4000);
    return () => window.clearTimeout(timer);
  }, [toast, dispatch]);

  function handleDragStart(event: DragStartEvent): void {
    justDragged.current = true;
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent): void {
    setActiveId(null);
    window.setTimeout(() => {
      justDragged.current = false;
    }, 0);

    const { active, over } = event;
    if (!over || over.id === active.id) return;

    const activeTask = taskEntities[String(active.id)];
    if (!activeTask) return;

    const overIsCol = over.data.current?.type === 'column';
    const destColumn = overIsCol ? String(over.id) : taskEntities[String(over.id)]?.column;
    if (!destColumn) return;

    // Ordered ids in the destination column, without the dragged task.
    const ids = (tasksByColumn.get(destColumn) ?? [])
      .map((task) => task._id)
      .filter((id) => id !== activeTask._id);

    let idx = overIsCol ? ids.length : ids.indexOf(String(over.id));
    if (idx === -1) idx = ids.length;

    const beforeId = ids[idx - 1] ?? null;
    const afterId = ids[idx] ?? null;

    dispatch(
      moveTask({
        taskId: activeTask._id,
        columnId: destColumn,
        beforeId,
        afterId,
        prev: {
          taskId: activeTask._id,
          columnId: activeTask.column,
          rank: activeTask.rank,
        },
      }),
    );
  }

  function handleDragCancel(): void {
    setActiveId(null);
    justDragged.current = false;
  }

  const activeTask = activeId ? taskEntities[activeId] : undefined;
  const modalTask =
    modal && 'taskId' in modal ? (tasks.find((task) => task._id === modal.taskId) ?? null) : null;
  const showModal = modal !== null && (modalTask !== null || !('taskId' in modal));

  return (
    <>
      <BoardFilters
        project={project}
        filter={filter}
        onChange={setFilter}
        shown={visibleTasks.length}
        total={tasks.length}
      />

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={handleDragCancel}
      >
        {/* Snap-scrolling rail on phones, plain row from md up. Negative margin
            lets the first card line up with the page gutter while scrolling. */}
        <div
          aria-label={`${project.name} board`}
          role="group"
          className="scroll-slim -mx-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:snap-none md:gap-4 md:px-0 md:pb-6"
        >
          {columns.map((column) => (
            <Column
              key={column._id}
              column={column}
              tasks={visibleByColumn.get(column._id) ?? []}
              filtered={filtering}
              onNewTask={openNewTask}
              onOpenTask={openTask}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? (
            <TaskCard
              id={activeTask._id}
              title={activeTask.title}
              priority={activeTask.priority}
              dueDate={activeTask.dueDate ?? null}
              assigneeNames={activeTask.assignees.map((assignee) => assignee.name).join(',')}
              labels={activeTask.labels.join(',')}
              isOverlay
            />
          ) : null}
        </DragOverlay>
      </DndContext>

      {showModal ? (
        <TaskModal
          key={activeTaskId(modal) ?? columnIdOf(modal) ?? 'new'}
          project={project}
          task={modalTask}
          columnId={modal && 'columnId' in modal ? modal.columnId : null}
          onClose={() => setModal(null)}
        />
      ) : null}

      {toast ? (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 flex w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-card-hover animate-slide-up md:bottom-6"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span className="min-w-0 break-words">{toast}</span>
        </div>
      ) : null}
    </>
  );
}

function activeTaskId(modal: ModalState): string | null {
  return modal && 'taskId' in modal ? modal.taskId : null;
}

function columnIdOf(modal: ModalState): string | null {
  return modal && 'columnId' in modal ? modal.columnId : null;
}
