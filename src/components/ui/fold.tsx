import type { ReactNode } from 'react';
import Link from 'next/link';
import { Card } from './card';
import { cn } from './cn';
import { ChevronDownIcon } from './icons';

/**
 * A card that folds: its title (and a line under it) always shows, the rest opens on a click. For
 * setup and rarely used parts of a page, so the daily part comes first. Native <details>, no JS.
 */
export function Fold({ title, description, open, id, className, children }: { title: ReactNode; description?: ReactNode; open?: boolean; id?: string; className?: string; children: ReactNode }) {
  return (
    <Card id={id} className={cn('scroll-mt-20', className)}>
      <details className="group" open={open}>
        <summary className="flex cursor-pointer list-none items-center gap-3 rounded-xl p-4 transition-colors hover:bg-surface-muted/50 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-semibold text-ink">{title}</span>
            {description && <span className="text-[13px] leading-relaxed text-ink-subtle">{description}</span>}
          </span>
          <ChevronDownIcon className="ml-auto h-4 w-4 flex-none text-ink-subtle transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="flex flex-col gap-4 px-4 pb-4 sm:px-5 sm:pb-5">{children}</div>
      </details>
    </Card>
  );
}

/** One part of a page at a time, as links (?tab=), so the browser's back button and shared links work. */
export function PageTabs({ tabs, current, href }: { tabs: readonly { id: string; label: string; count?: number }[]; current: string; href: (id: string) => string }) {
  return (
    <nav aria-label="Sections" className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={href(t.id)}
          aria-current={current === t.id ? 'page' : undefined}
          className={cn(
            '-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors',
            current === t.id ? 'border-primary-600 text-ink' : 'border-transparent text-ink-muted hover:border-line-strong hover:text-ink',
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="rounded-full bg-surface-muted px-1.5 text-xs tabular-nums text-ink-subtle">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Picks the page's tab from ?tab=, else the first. */
export function pickTab<T extends string>(tabs: readonly { id: T }[], wanted: string | undefined, fallback = tabs[0]!.id): T {
  return tabs.find((t) => t.id === wanted)?.id ?? fallback;
}
