import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import clsx from 'clsx';

import { TaskCard, type TaskCardProps } from './TaskCard';

interface SortableTaskCardProps extends Omit<TaskCardProps, 'isOverlay'> {
  onOpen: (taskId: string) => void;
}

/** Wraps a primitive-props card with dnd-kit sortable behaviour + click-to-open. */
export function SortableTaskCard({ onOpen, ...card }: SortableTaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: card.id,
    data: { type: 'task' },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(card.id)}
      role="button"
      tabIndex={0}
      aria-label={`Open task ${card.title}`}
      className={clsx(
        'cursor-grab touch-manipulation rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-100',
        isDragging && 'opacity-40',
      )}
    >
      <TaskCard {...card} />
    </div>
  );
}
