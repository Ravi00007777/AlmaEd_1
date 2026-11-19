import Link from 'next/link';
import type { NavItem } from '@/lib/nav';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckIcon, ChevronRightIcon } from '@/components/ui/icons';

export type Task = { href: string; label: string; hint: string };

/** Top of a dashboard home: tiles to the main pages, and what's waiting today (nothing, when `tasks` is empty). */
export function Workspace({ tiles, tasks }: { tiles: NavItem[]; tasks: Task[] }) {
  return (
    <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_18rem]">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {tiles.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-surface px-3 py-8 text-center text-base text-ink shadow-sm transition-colors hover:border-primary-300 hover:text-primary-700"
          >
            <Icon className="h-8 w-8 text-primary-600" />
            {label}
          </Link>
        ))}
      </div>
      <Card className="rounded-2xl bg-surface-muted/60">
        <CardHeader>
          <CardTitle className="text-lg">Tasks for today</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {tasks.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-ink-subtle">
              <CheckIcon className="h-4 w-4 text-success" />
              Nothing waiting.
            </p>
          ) : (
            tasks.map((t) => (
              <Link key={t.href + t.label} href={t.href} className="group flex items-center justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 transition-colors hover:border-primary-300">
                <span>
                  <span className="block text-sm font-medium text-ink">{t.label}</span>
                  <span className="block text-xs text-ink-subtle">{t.hint}</span>
                </span>
                <ChevronRightIcon className="h-4 w-4 flex-none text-ink-subtle group-hover:text-primary-600" />
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** "3 requests" / "1 request". */
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
