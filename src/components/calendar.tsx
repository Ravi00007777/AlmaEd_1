'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent, type ReactNode } from 'react';
import { useFormState } from 'react-dom';
import { cn } from '@/components/ui/cn';
import { buttonVariants } from '@/components/ui/button';
import { ChevronLeftIcon, ChevronRightIcon, XIcon } from '@/components/ui/icons';
import { EventDialog } from '@/components/event-dialog';
import { ErrorText, Input, Select, SubmitButton } from '@/components/form';
import { addClass, updateClassTopic } from '@/app/(dashboard)/admin/batches/actions';
import { calendarRange, DAY, inputValue, lanes, minuteOf, msOf, shiftMonth, stepDate, ymdOf, type CalendarView } from '@/lib/calendar-layout';

// AlmaEd's calendar (Admin and Teacher → Calendar). Schedule, the default: the week as a list, each day
// in full with one row per entry, so classes at the same time never squeeze into thin columns.
// The rest is Google Calendar's layout: Day and Week as a time grid
// (hours down the side, each entry a block at its real time and length, overlaps side by side, a
// red line for now), Month as a grid of days, a small month to jump to any date, Today and ‹ ›.
// Given `batches` (admin), a click on an empty time adds a class there, and a class can be dragged
// to another time or day, after a confirm. Both use the batch page's actions, so the batch and
// Google Calendar follow within seconds. Times are IST wherever the viewer is.

export type CalendarEvent = {
  id: string;
  start: number; // ms
  end: number;
  title: string;
  detail?: string;
  kind: 'class' | 'test' | 'demo' | 'busy' | 'google';
  cancelled?: boolean;
  allDay?: boolean;
  href?: string;
  /** Details shown in a dialog when the entry is clicked (instead of following href). */
  panel?: ReactNode;
  /** A scheduled class admin may drag: the edit form's other fields, kept as they are. */
  move?: { classId: string; topic: string; meetLink: string; address: string };
};
export type CalendarBatch = { id: string; name: string; meetLink: string };

const HOUR = 48; // px an hour in the time grid
const PX = HOUR / 60;
const quarter = (minute: number) => Math.min(24 * 60 - 15, Math.max(0, Math.round(minute / 15) * 15));
const tone = {
  class: 'border-primary-600 bg-primary-600/10',
  test: 'border-info bg-info-soft',
  demo: 'border-accent bg-accent-soft',
  google: 'border-ink-subtle bg-surface-muted',
  busy: 'border-line-strong bg-surface-muted',
} as const;
const legend = [
  ['class', 'Batch class', 'bg-primary-600'],
  ['test', 'Test', 'bg-info'],
  ['demo', 'Demo class', 'bg-accent'],
  ['google', 'Google Calendar', 'bg-ink-subtle'],
  ['busy', 'Busy (Google)', 'bg-line-strong'],
] as const;
const dialogClass = 'w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line bg-surface p-0 text-left text-ink shadow-lg backdrop:bg-ink/30';
const fmt = (ms: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ...o }).format(ms);
const time = (ms: number) => fmt(ms, { hour: 'numeric', minute: '2-digit' });
const when = (ms: number) => fmt(ms, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const stop = (e: MouseEvent) => e.stopPropagation();

export function Calendar({
  view,
  ymd,
  events,
  query = {},
  batches,
  pull,
}: {
  view: CalendarView;
  ymd: string;
  events: CalendarEvent[];
  /** The page's filters, kept on every link. */
  query?: Record<string, string | undefined>;
  /** Admin only: lets a click add a class, and a drag move one. */
  batches?: CalendarBatch[];
  /** Admin with a connected Google Calendar: brings in the changes made there. */
  pull?: () => Promise<number>;
}) {
  const { start, days } = calendarRange(view, ymd);
  const dayList = Array.from({ length: days }, (_, i) => ymdOf(start + i * DAY));
  const today = ymdOf(Date.now());
  const [now, setNow] = useState<number | null>(null);
  const [adding, setAdding] = useState<number | null>(null);
  const [moving, setMoving] = useState<{ e: CalendarEvent; to: number } | null>(null);
  const [preview, setPreview] = useState<{ ymd: string; minute: number } | null>(null);
  const drag = useRef<{ e: CalendarEvent; grab: number } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // The red "now" line moves every minute (and only in the browser, so the server's render matches).
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60e3);
    return () => clearInterval(t);
  }, []);

  // On opening, and on coming back to the tab (from Google Calendar, say): what changed in Google.
  // A change found refreshes the page by itself; coming back also refreshes Google's own events.
  const router = useRouter();
  useEffect(() => {
    if (!pull) return;
    void pull();
    const back = () => void pull().then(() => router.refresh());
    window.addEventListener('focus', back);
    return () => window.removeEventListener('focus', back);
  }, [pull, router]);

  // The time grid opens on the first class shown (else 8 am), as Google opens on working hours.
  const timed = events.filter((e) => !e.allDay);
  const shownTimes = timed.filter((e) => dayList.includes(ymdOf(e.start))).map((e) => minuteOf(e.start));
  const firstMinute = shownTimes.length ? Math.min(...shownTimes) : 8 * 60;
  useEffect(() => {
    scroller.current?.scrollTo({ top: Math.max(0, firstMinute - 30) * PX });
  }, [firstMinute, view, ymd]);

  const href = (v: CalendarView, d?: string) => {
    const p = new URLSearchParams(Object.entries(query).filter((q): q is [string, string] => !!q[1]));
    p.set('view', v);
    if (d) p.set('date', d);
    return `?${p}`;
  };

  // Dragging: where the pointer grabbed the block, so it lands where it is dropped.
  const startDrag = (e: CalendarEvent) => (ev: DragEvent<HTMLDivElement>) => {
    ev.dataTransfer.setData('text/plain', e.id);
    ev.dataTransfer.effectAllowed = 'move';
    drag.current = { e, grab: (ev.clientY - ev.currentTarget.getBoundingClientRect().top) / PX };
  };
  const endDrag = () => {
    drag.current = null;
    setPreview(null);
  };
  // The new time: under the pointer in the time grid, the same time of day in the month.
  const dropMinute = (ev: DragEvent<HTMLElement>, timedGrid: boolean) =>
    timedGrid ? quarter((ev.clientY - ev.currentTarget.getBoundingClientRect().top) / PX - drag.current!.grab) : minuteOf(drag.current!.e.start);
  const dragOver = (d: string, timedGrid: boolean) => (ev: DragEvent<HTMLElement>) => {
    if (!drag.current) return;
    ev.preventDefault();
    const minute = dropMinute(ev, timedGrid);
    setPreview((p) => (p?.ymd === d && p.minute === minute ? p : { ymd: d, minute }));
  };
  const drop = (d: string, timedGrid: boolean) => (ev: DragEvent<HTMLElement>) => {
    if (!drag.current) return;
    ev.preventDefault();
    const { e } = drag.current;
    const to = msOf(d, dropMinute(ev, timedGrid));
    endDrag();
    if (to !== e.start) setMoving({ e, to });
  };
  // A click on an empty time (or day, in the month) opens "add a class" there.
  const addAt = (d: string, minute?: number) => (ev: MouseEvent<HTMLElement>) => {
    if (!batches) return;
    const y = (ev.clientY - ev.currentTarget.getBoundingClientRect().top) / PX;
    setAdding(msOf(d, minute ?? quarter(Math.floor(y / 15) * 15)));
  };

  const entry = (e: CalendarEvent, className: string, chip: ReactNode, style?: CSSProperties) => {
    const cls = cn('overflow-hidden rounded-md border-l-[3px] text-left text-xs text-ink', tone[e.kind], e.cancelled && 'line-through opacity-60', className);
    const canDrag = !!(batches && e.move) && view !== 'schedule';
    if (e.panel) {
      return (
        <EventDialog
          key={e.id}
          label={e.title}
          chip={chip}
          className={cn(cls, 'cursor-pointer hover:brightness-95', canDrag && 'active:cursor-grabbing')}
          triggerProps={{ style, title: e.title, draggable: canDrag, onDragStart: canDrag ? startDrag(e) : undefined, onDragEnd: endDrag }}
        >
          {e.panel}
        </EventDialog>
      );
    }
    return e.href ? (
      <Link key={e.id} href={e.href} onClick={stop} style={style} title={e.title} className={cn(cls, 'hover:brightness-95')}>
        {chip}
      </Link>
    ) : (
      <div key={e.id} onClick={stop} style={style} title={e.title} className={cls}>
        {chip}
      </div>
    );
  };

  const [first, last] = [dayList[0]!, dayList[dayList.length - 1]!];
  const title =
    view === 'day'
      ? fmt(msOf(ymd), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
      : view === 'month' || first.slice(0, 7) === last.slice(0, 7)
        ? fmt(msOf(view === 'month' ? ymd : first), { month: 'long', year: 'numeric' })
        : `${fmt(msOf(first), { month: 'short' })} – ${fmt(msOf(last), { month: 'short', year: 'numeric' })}`;
  const sameMonth = (d: string) => d.slice(0, 7) === ymd.slice(0, 7);
  const allDay = events.filter((e) => e.allDay && dayList.includes(ymdOf(e.start)));

  const timeGrid = (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex border-b border-line">
        <div className="w-14 flex-none" />
        {dayList.map((d) => (
          <div key={d} className="min-w-0 flex-1 border-l border-line py-2 text-center">
            <p className={cn('text-[11px] font-medium uppercase', d === today ? 'text-primary-700' : 'text-ink-subtle')}>{fmt(msOf(d), { weekday: 'short' })}</p>
            <Link
              href={href('day', d)}
              className={cn('mx-auto mt-0.5 flex h-9 w-9 items-center justify-center rounded-full text-lg', d === today ? 'bg-primary-600 text-white' : 'text-ink hover:bg-surface-muted')}
            >
              {Number(d.slice(8))}
            </Link>
          </div>
        ))}
      </div>
      {allDay.length > 0 && (
        <div className="flex border-b border-line">
          <div className="w-14 flex-none pr-2 pt-1.5 text-right text-[10px] text-ink-subtle">All day</div>
          {dayList.map((d) => (
            <div key={d} className="flex min-w-0 flex-1 flex-col gap-0.5 border-l border-line p-1">
              {allDay.filter((e) => ymdOf(e.start) === d).map((e) => entry(e, 'truncate px-1.5 py-0.5', e.title))}
            </div>
          ))}
        </div>
      )}
      <div ref={scroller} className="max-h-[70vh] overflow-y-auto">
        <div className="relative flex" style={{ height: 24 * HOUR }}>
          <div className="relative w-14 flex-none">
            {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
              <span key={h} className="absolute right-2 -translate-y-1/2 text-[10px] text-ink-subtle" style={{ top: h * HOUR }}>
                {fmt(msOf('2026-01-01', h * 60), { hour: 'numeric' })}
              </span>
            ))}
          </div>
          {dayList.map((d) => {
            const dayEvents = timed.filter((e) => ymdOf(e.start) === d);
            const placed = lanes(dayEvents);
            return (
              <div
                key={d}
                onClick={addAt(d)}
                onDragOver={dragOver(d, true)}
                onDrop={drop(d, true)}
                className={cn(
                  'relative min-w-0 flex-1 border-l border-line [background-image:linear-gradient(to_bottom,rgb(var(--line))_1px,transparent_1px)] [background-size:100%_48px]',
                  batches && 'cursor-cell',
                  d === today && 'bg-primary-50/40',
                )}
              >
                {dayEvents.map((e) => {
                  const { lane, of } = placed.get(e.id)!;
                  const height = Math.max(20, ((Math.min(e.end, msOf(d) + DAY) - e.start) / 60000) * PX - 2);
                  const chip =
                    height < 40 ? (
                      <p className="truncate">
                        <span className="font-medium">{e.title}</span>, {time(e.start)}
                      </p>
                    ) : (
                      <>
                        <p className="truncate font-medium">{e.title}</p>
                        <p className="truncate text-ink-muted">
                          {time(e.start)} – {time(e.end)}
                          {e.detail ? ` · ${e.detail}` : ''}
                        </p>
                      </>
                    );
                  return entry(e, 'absolute px-1.5 py-1', chip, {
                    top: minuteOf(e.start) * PX,
                    height,
                    left: `calc(${(lane / of) * 100}% + 2px)`,
                    width: `calc(${100 / of}% - 4px)`,
                  });
                })}
                {preview?.ymd === d && drag.current && (
                  <div
                    className="pointer-events-none absolute inset-x-1 rounded-md border-2 border-dashed border-primary-500 bg-primary-600/10 px-1.5 py-0.5 text-xs font-medium text-primary-700"
                    style={{ top: preview.minute * PX, height: Math.max(20, ((drag.current.e.end - drag.current.e.start) / 60000) * PX - 2) }}
                  >
                    {time(msOf(d, preview.minute))}
                  </div>
                )}
                {now !== null && ymdOf(now) === d && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-danger" style={{ top: minuteOf(now) * PX }}>
                    <span className="absolute -left-1.5 -top-[7px] h-3 w-3 rounded-full bg-danger" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const monthGrid = (
    <div className="overflow-hidden rounded-lg border border-line">
      <div className="grid grid-cols-7 border-b border-line bg-surface-muted">
        {dayList.slice(0, 7).map((d) => (
          <p key={d} className="py-1.5 text-center text-[11px] font-medium uppercase text-ink-subtle">
            {fmt(msOf(d), { weekday: 'short' })}
          </p>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px bg-line">
        {dayList.map((d) => {
          const dayEvents = events.filter((e) => ymdOf(e.start) === d).sort((a, b) => Number(!a.allDay) - Number(!b.allDay) || a.start - b.start);
          return (
            <div
              key={d}
              onClick={addAt(d, 17 * 60)}
              onDragOver={dragOver(d, false)}
              onDrop={drop(d, false)}
              className={cn('flex min-h-28 min-w-0 flex-col gap-0.5 p-1.5', sameMonth(d) ? 'bg-surface' : 'bg-canvas', batches && 'cursor-cell', preview?.ymd === d && 'ring-2 ring-inset ring-primary-500')}
            >
              <Link
                href={href('day', d)}
                onClick={stop}
                className={cn(
                  'mb-0.5 flex h-6 w-6 items-center justify-center self-center rounded-full text-xs',
                  d === today ? 'bg-primary-600 font-medium text-white' : sameMonth(d) ? 'text-ink hover:bg-surface-muted' : 'text-ink-subtle hover:bg-surface-muted',
                )}
              >
                {Number(d.slice(8))}
              </Link>
              {dayEvents.slice(0, 3).map((e) =>
                entry(
                  e,
                  'truncate px-1.5 py-0.5',
                  <>
                    {!e.allDay && <span className="text-ink-muted">{time(e.start)} </span>}
                    {e.title}
                  </>,
                ),
              )}
              {dayEvents.length > 3 && (
                <Link href={href('day', d)} onClick={stop} className="px-1.5 text-xs font-medium text-ink-subtle hover:text-ink">
                  {dayEvents.length - 3} more
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const scheduleList = (
    <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
      {dayList.map((d) => {
        const dayEvents = events.filter((e) => ymdOf(e.start) === d).sort((a, b) => Number(!a.allDay) - Number(!b.allDay) || a.start - b.start);
        return (
          <section key={d} className={cn('flex flex-col gap-2 p-3 sm:flex-row sm:gap-4', d === today && 'bg-primary-50/40')}>
            <div className="flex items-baseline gap-2 sm:w-28 sm:flex-none sm:flex-col sm:gap-0.5">
              <Link href={href('day', d)} className={cn('text-sm font-semibold hover:underline', d === today ? 'text-primary-700' : 'text-ink')}>
                {fmt(msOf(d), { weekday: 'short', day: 'numeric', month: 'short' })}
              </Link>
              <span className="text-xs text-ink-subtle">{d === today ? 'Today · ' : ''}{dayEvents.length || 'Nothing'}{dayEvents.length ? (dayEvents.length === 1 ? ' entry' : ' entries') : ''}</span>
              {batches && (
                <button type="button" onClick={() => setAdding(msOf(d, 17 * 60))} className="text-xs font-medium text-primary-700 hover:underline">
                  + Add class
                </button>
              )}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              {dayEvents.map((e) =>
                entry(
                  e,
                  'flex flex-wrap items-baseline gap-x-4 gap-y-0.5 px-3 py-2 text-sm',
                  <>
                    <span className="w-40 flex-none font-medium tabular-nums">{e.allDay ? 'All day' : `${time(e.start)} – ${time(e.end)}`}</span>
                    <span className="min-w-0 flex-1 basis-64">
                      <span className="block font-medium">{e.title}</span>
                      {e.detail && <span className="block text-xs text-ink-muted">{e.detail}</span>}
                    </span>
                  </>,
                ),
              )}
            </div>
          </section>
        );
      })}
    </div>
  );

  const mini = calendarRange('month', ymd);
  const miniDays = Array.from({ length: mini.days }, (_, i) => ymdOf(mini.start + i * DAY));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={href(view)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
          Today
        </Link>
        <Link href={href(view, stepDate(view, ymd, -1))} aria-label="Previous" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'px-2' })}>
          <ChevronLeftIcon className="h-4 w-4" />
        </Link>
        <Link href={href(view, stepDate(view, ymd, 1))} aria-label="Next" className={buttonVariants({ variant: 'ghost', size: 'sm', className: 'px-2' })}>
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
        <h2 className="ml-1 text-lg font-semibold text-ink">{title}</h2>
        <nav aria-label="Calendar view" className="ml-auto inline-flex rounded-lg border border-line p-0.5">
          {(['schedule', 'day', 'week', 'month'] as const).map((v) => (
            <Link
              key={v}
              href={href(v, ymd)}
              aria-current={v === view ? 'page' : undefined}
              className={cn('rounded-md px-3 py-1 text-sm capitalize transition-colors', v === view ? 'bg-surface-muted font-medium text-ink' : 'text-ink-muted hover:text-ink')}
            >
              {v}
            </Link>
          ))}
        </nav>
      </div>

      <div className="flex gap-6">
        <div className="hidden w-56 flex-none lg:block">
          <div className="flex items-center justify-between px-1">
            <p className="text-sm font-medium text-ink">{fmt(msOf(ymd), { month: 'long', year: 'numeric' })}</p>
            <div className="flex">
              <Link href={href(view, shiftMonth(ymd, -1))} aria-label="Previous month" className="rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink">
                <ChevronLeftIcon className="h-4 w-4" />
              </Link>
              <Link href={href(view, shiftMonth(ymd, 1))} aria-label="Next month" className="rounded-md p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink">
                <ChevronRightIcon className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-7 gap-y-0.5 text-center text-[11px]">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((w, i) => (
              <span key={i} className="py-1 font-medium text-ink-subtle">
                {w}
              </span>
            ))}
            {miniDays.map((d) => (
              <Link
                key={d}
                href={href(view, d)}
                className={cn(
                  'mx-auto flex h-7 w-7 items-center justify-center rounded-full',
                  d === today
                    ? 'bg-primary-600 font-medium text-white'
                    : view !== 'month' && dayList.includes(d)
                      ? 'bg-primary-600/10 text-primary-700'
                      : sameMonth(d)
                        ? 'text-ink hover:bg-surface-muted'
                        : 'text-ink-subtle hover:bg-surface-muted',
                )}
              >
                {Number(d.slice(8))}
              </Link>
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1">{view === 'month' ? monthGrid : view === 'schedule' ? scheduleList : timeGrid}</div>
      </div>

      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-subtle">
        {legend
          .filter(([kind]) => kind === 'class' || events.some((e) => e.kind === kind))
          .map(([kind, label, bg]) => (
            <span key={kind} className="flex items-center gap-1.5">
              <span className={cn('h-3 w-0.5', bg)} /> {label}
            </span>
          ))}
        <span>Times in IST</span>
        {batches && <span>{view === 'schedule' ? 'Click a class for its details; + Add class adds one that day.' : 'Click an empty time to add a class; drag a class to move it.'}</span>}
      </p>

      {batches && <AddDialog at={adding} batches={batches} onClose={() => setAdding(null)} />}
      <MoveDialog moving={moving} onClose={() => setMoving(null)} />
    </div>
  );
}

// "Add a class" at the clicked time: the batch page's form (addClass), which also pushes to Google.
function AddDialog({ at, batches, onClose }: { at: number | null; batches: CalendarBatch[]; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (at !== null && !ref.current?.open) ref.current?.showModal();
  }, [at]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-label="Add a class" className={dialogClass}>
      {at !== null && <AddForm key={at} at={at} batches={batches} done={() => ref.current?.close()} />}
    </dialog>
  );
}

function AddForm({ at, batches, done }: { at: number; batches: CalendarBatch[]; done: () => void }) {
  const [state, formAction] = useFormState(addClass, undefined);
  const router = useRouter();
  const [batchId, setBatchId] = useState('');
  const [topic, setTopic] = useState('');
  const [test, setTest] = useState(false);
  useEffect(() => {
    if (state && !state.error) {
      done();
      router.refresh();
    }
  }, [state, done, router]);

  return (
    <form action={formAction} className="relative flex flex-col gap-4 p-5 text-sm">
      <button type="button" onClick={done} aria-label="Close" className="absolute right-3 top-3 rounded-md p-1.5 text-ink-subtle hover:bg-surface-muted hover:text-ink">
        <XIcon className="h-4 w-4" />
      </button>
      <div className="pr-8">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">New class</p>
        <h2 className="mt-1 text-lg font-semibold text-ink">
          {fmt(at, { weekday: 'long', day: 'numeric', month: 'long' })}, {time(at)}
        </h2>
      </div>
      <label className="flex flex-col gap-1.5 font-medium text-ink">
        Batch
        <Select name="batchId" required value={batchId} onChange={(e) => setBatchId(e.target.value)}>
          <option value="" disabled>
            Choose a batch
          </option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex flex-col gap-1.5 font-medium text-ink">
        Date and time (IST)
        <Input name="scheduledAt" type="datetime-local" required defaultValue={inputValue(at)} />
      </label>
      <label className="flex flex-col gap-1.5 font-medium text-ink">
        Topic (optional)
        <Input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={190} placeholder="e.g. Quadratic equations" />
      </label>
      <label className="flex items-center gap-2 text-ink-muted">
        <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} className="h-4 w-4 accent-primary-600" />
        This is a test
      </label>
      {/* Tests are classes whose topic starts "Test:", as everywhere else. */}
      <input type="hidden" name="topic" value={test ? `Test: ${topic}`.trim() : topic} />
      <input type="hidden" name="meetLink" value={batches.find((b) => b.id === batchId)?.meetLink ?? ''} />
      {state?.error && <ErrorText>{state.error}</ErrorText>}
      <p className="text-xs text-ink-subtle">Added to the batch and Google Calendar within seconds, and the teacher and students get a calendar invite.</p>
      <div className="flex gap-2">
        <SubmitButton>Add class</SubmitButton>
        <button type="button" onClick={done} className={buttonVariants({ variant: 'ghost' })}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// "Move this class?" after a drop: the batch page's edit form (updateClassTopic) with only the time changed.
function MoveDialog({ moving, onClose }: { moving: { e: CalendarEvent; to: number } | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  // The dialog closes (and this form goes) as soon as Move is pressed, which loses the action's own
  // refresh, so the calendar is refreshed here once the move is saved.
  const move = async (form: FormData) => {
    await updateClassTopic(form);
    router.refresh();
  };
  useEffect(() => {
    if (moving && !ref.current?.open) ref.current?.showModal();
  }, [moving]);
  const m = moving?.e.move;
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-label="Move this class" className={dialogClass}>
      {moving && m && (
        <form action={move} onSubmit={() => ref.current?.close()} className="flex flex-col gap-4 p-5 text-sm">
          <input type="hidden" name="classId" value={m.classId} />
          <input type="hidden" name="topic" value={m.topic} />
          <input type="hidden" name="meetLink" value={m.meetLink} />
          <input type="hidden" name="address" value={m.address} />
          <input type="hidden" name="scheduledAt" value={inputValue(moving.to)} />
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-subtle">Move this class?</p>
            <h2 className="mt-1 text-lg font-semibold text-ink">{moving.e.title}</h2>
          </div>
          <p className="text-ink-muted">
            <span className="line-through">{when(moving.e.start)}</span> → <span className="font-medium text-ink">{when(moving.to)}</span> IST
          </p>
          <p className="text-xs text-ink-subtle">The teacher and students get an updated calendar invite, and Google Calendar updates within seconds.</p>
          <div className="flex gap-2">
            <SubmitButton>Move</SubmitButton>
            <button type="button" onClick={() => ref.current?.close()} className={buttonVariants({ variant: 'ghost' })}>
              Keep
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
