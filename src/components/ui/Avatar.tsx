import clsx from 'clsx';

const PALETTE = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-rose-500',
  'bg-amber-500',
  'bg-sky-500',
  'bg-purple-500',
];

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

function toneFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash + char.charCodeAt(0)) % PALETTE.length;
  return PALETTE[hash] ?? PALETTE[0];
}

interface AvatarProps {
  name: string;
  title?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export function Avatar({ name, title, size = 'md', className }: AvatarProps) {
  return (
    <span
      title={title ?? name}
      aria-label={name}
      className={clsx(
        'inline-flex items-center justify-center rounded-full font-semibold text-white ring-2 ring-white',
        size === 'sm' ? 'h-6 w-6 text-[10px]' : 'h-8 w-8 text-xs',
        toneFor(name),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
