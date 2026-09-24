import { cn } from './cn';

const palette = [
  'bg-indigo-100 text-indigo-700',
  'bg-teal-100 text-teal-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
  'bg-emerald-100 text-emerald-700',
  'bg-sky-100 text-sky-700',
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
        className={cn('inline-block h-8 w-8 flex-none rounded-full object-cover', className)}
      />
    );
  }
  return (
    <span
      className={cn(
        'inline-flex h-8 w-8 flex-none items-center justify-center rounded-full text-xs font-semibold',
        colorFor(name),
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
