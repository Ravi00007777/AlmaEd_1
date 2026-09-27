import { cn } from './cn';

const palette = [
  'bg-primary-100 text-primary-800',
  'bg-accent-soft text-accent',
  'bg-sky-100 text-sky-800',
  'bg-violet-100 text-violet-800',
  'bg-teal-100 text-teal-800',
  'bg-amber-100 text-amber-800',
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0] + parts[1]![0]).toUpperCase();
}

function colorFor(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return palette[hash % palette.length];
}

export function Avatar({ name, image, className }: { name: string; image?: string | null; className?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a 256px JPEG from our own bucket; next/image adds nothing here
      <img
        src={image}
        alt={name}
        className={cn('inline-block h-8 w-8 flex-none rounded-full object-cover ring-2 ring-surface shadow-xs', className)}
      />
    );
  }
  return (
    <span
      className={cn(
        'inline-flex h-8 w-8 flex-none items-center justify-center rounded-full text-xs font-semibold ring-2 ring-surface shadow-xs',
        colorFor(name),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
