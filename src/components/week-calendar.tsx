import Link from 'next/link';
import type { ReactNode } from 'react';
import { EventDialog } from '@/components/event-dialog';
import { cn } from '@/components/ui/cn';
import { buttonVariants } from '@/components/ui/button';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/ui/icons';
import { formatIstDay, formatIstTime, istYmd } from '@/lib/ist';

// panel: details shown in a dialog when the entry is clicked (instead of following href).
export type CalendarEvent = {
  id: string;
  at: Date;
  title: string;
  detail?: string;
  href?: string;
  kind: 'class' | 'test' | 'demo' | 'busy' | 'google';
  cancelled?: boolean;
  allDay?: boolean;
  panel?: ReactNode;
};

const border = { class: 'border-primary-600', test: 'border-info', demo: 'border-accent', busy: 'border-line-strong', google: 'border-ink-subtle' } as const;
const legend = [
  ['class', 'Batch class', 'bg-primary-600'],
  ['test', 'Test', 'bg-info'],
  ['demo', 'Demo class', 'bg-accent'],
  ['google', 'Google Calendar', 'bg-ink-subtle'],
] as const;

const DAY_MS = 24 * 3600e3;

// A week, Monday to Sunday in IST, one column a day (stacked on phones). `query` keeps the page's
// filters on the previous / next week links.
export function WeekCalendar({ start, events, query = {} }: { start: Date; events: CalendarEvent[]; query?: Record<string, string | undefined> }) {
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getTime() + i * DAY_MS));
  const today = istYmd(new Date());
  const href = (week?: Date) => {
    const p = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1]));
    if (week) p.set('week', istYmd(week));
    const s = p.toString();
    return s ? `?${s}` : '?';
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Link href={href(new Date(start.getTime() - 7 * DAY_MS))} aria-label="Previous week" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          <ChevronLeftIcon className="h-4 w-4" />
        </Link>
        <Link href={href()} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          This week
        </Link>
        <Link href={href(new Date(start.getTime() + 7 * DAY_MS))} aria-label="Next week" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
        <span className="ml-2 text-sm font-medium text-ink">
          {formatIstDay(days[0])} – {formatIstDay(days[6])}
        </span>
      </div>

      <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-7">
        {days.map((d) => {
          const ymd = istYmd(d);
          const dayEvents = events.filter((e) => istYmd(e.at) === ymd).sort((a, b) => a.at.getTime() - b.at.getTime());
          return (
            <div key={ymd} className={cn('flex min-h-28 flex-col gap-1.5 p-2', ymd === today ? 'bg-primary-50' : 'bg-surface')}>
              <p className={cn('text-xs font-medium', ymd === today ? 'text-primary-700' : 'text-ink-subtle')}>{formatIstDay(d)}</p>
              {dayEvents.map((e) => {
                const body = (
                  <>
                    <span className="tabular-nums text-ink-subtle">{e.allDay ? 'All day' : formatIstTime(e.at)}</span>
                    <span className={cn('font-medium text-ink', e.cancelled && 'line-through')}>{e.title}</span>
                    {e.detail && <span className="text-ink-muted">{e.detail}</span>}
                  </>
                );
                const cls = cn('flex flex-col rounded-md border-l-2 bg-surface-muted px-2 py-1 text-left text-xs', border[e.kind], e.cancelled && 'opacity-60');
                return e.panel ? (
                  <EventDialog key={e.id} label={e.title} chip={body} className={cn(cls, 'w-full transition-colors hover:bg-surface')}>
                    {e.panel}
                  </EventDialog>
                ) : e.href ? (
                  <Link key={e.id} href={e.href} className={cn(cls, 'transition-colors hover:bg-surface')}>
                    {body}
                  </Link>
                ) : (
                  <div key={e.id} className={cls}>
                    {body}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-subtle">
        {legend
          .filter(([kind]) => kind === 'class' || kind === 'demo' || events.some((e) => e.kind === kind))
          .map(([kind, label, bg]) => (
            <span key={kind} className="flex items-center gap-1.5">
              <span className={cn('h-3 w-0.5', bg)} /> {label}
            </span>
          ))}
        <span>Times in IST</span>
      </p>
    </div>
  );
}
