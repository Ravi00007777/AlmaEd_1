import { cn } from './cn';

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0] + parts[1]![0]).toUpperCase();
}

export function Avatar({ name, image, className }: { name: string; image?: string | null; className?: string }) {
  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a 256px JPEG from our own bucket; next/image adds nothing here
      <img
        src={image}
        alt={name}
        className={cn('inline-block h-8 w-8 flex-none rounded-full object-cover ring-1 ring-line', className)}
      />
    );
  }
  return (
    <span
      className={cn(
        'inline-flex h-8 w-8 flex-none items-center justify-center rounded-full bg-surface-muted text-xs font-medium text-ink-muted ring-1 ring-line',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
