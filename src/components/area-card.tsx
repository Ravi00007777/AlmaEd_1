import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';

// A card on an area's overview (Admin → Schedule, People, Teaching, Money), like the reference
// app's dashboards: what needs doing, a few rows, and a link to the full list.
export function AreaCard({ title, count, href, empty, children }: { title: string; count?: number; href?: string; empty: string; children?: ReactNode }) {
  return (
    <Card>
      <CardContent className="flex h-full flex-col gap-3 pt-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold text-ink">
            {title}
            {count != null && <span className="ml-2 font-normal tabular-nums text-ink-subtle">{count}</span>}
          </h2>
          {href && (
            <Link href={href} className="flex-none text-sm text-primary-700 hover:underline">
              See all
            </Link>
          )}
        </div>
        {count === 0 ? <p className="rounded-lg bg-surface-muted px-4 py-6 text-center text-sm text-ink-subtle">{empty}</p> : <ul className="flex flex-col divide-y divide-line text-sm">{children}</ul>}
      </CardContent>
    </Card>
  );
}

export function AreaRow({ href, title, meta }: { href: string; title: string; meta?: string }) {
  return (
    <li>
      <Link href={href} className="flex items-baseline justify-between gap-3 py-2 hover:text-primary-700">
        <span className="truncate text-ink">{title}</span>
        {meta && <span className="flex-none text-xs text-ink-subtle">{meta}</span>}
      </Link>
    </li>
  );
}

/** A number on an overview, linked to its list. */
export function AreaStat({ label, value, href }: { label: string; value: string | number; href: string }) {
  return (
    <Link href={href} className="group rounded-xl border border-line bg-surface px-5 py-4 transition-colors hover:bg-surface-muted">
      <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-subtle">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink group-hover:text-primary-600">{value}</p>
    </Link>
  );
}
