// IST date maths and the time grid's layout for the calendar (Admin and Teacher → Calendar). Pure, so
// the server (which classes to load) and the browser (where to draw them) agree. IST is UTC+5:30
// all year, so no time zone library.
export const IST = 330 * 60000;
export const DAY = 864e5;
// schedule: the week as a list, each day in full (the default); the others are Google Calendar's.
export type CalendarView = 'schedule' | 'day' | 'week' | 'month';

/** "2026-11-25" for an instant, by the IST calendar. */
export const ymdOf = (ms: number) => new Date(ms + IST).toISOString().slice(0, 10);
/** Minutes since IST midnight. */
export const minuteOf = (ms: number) => Math.floor((((ms + IST) % DAY) + DAY) % DAY / 60000);
/** The instant of an IST date and minute of the day. */
export const msOf = (ymd: string, minute = 0) => Date.parse(`${ymd}T00:00:00+05:30`) + minute * 60000;
/** datetime-local's value for an instant: IST wall-clock time, which is what admins mean. */
export const inputValue = (ms: number) => new Date(ms + IST).toISOString().slice(0, 16);

const valid = (ymd?: string): ymd is string => !!ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd) && !Number.isNaN(msOf(ymd));
// Monday of the week holding `ymd`.
const mondayOf = (ymd: string) => msOf(ymd) - ((new Date(msOf(ymd) + IST).getUTCDay() + 6) % 7) * DAY;

/** The first of the month `by` months from `ymd`'s month. */
export function shiftMonth(ymd: string, by: number) {
  const [y, m] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1 + by, 1)).toISOString().slice(0, 10);
}

/** The days a view shows around `date` (else today): one day, Monday to Sunday (week, schedule), or the whole weeks of a month. */
export function calendarRange(view: CalendarView, date?: string, now = Date.now()) {
  const ymd = valid(date) ? date : ymdOf(now);
  if (view === 'day') return { ymd, start: msOf(ymd), days: 1 };
  if (view === 'week' || view === 'schedule') return { ymd, start: mondayOf(ymd), days: 7 };
  const first = shiftMonth(ymd, 0);
  const start = mondayOf(first);
  const end = mondayOf(ymdOf(msOf(shiftMonth(ymd, 1)) - DAY)) + 7 * DAY;
  return { ymd, start, days: Math.round((end - start) / DAY) };
}

/** Where ‹ and › go: a day, a week, or the first of the next month. */
export const stepDate = (view: CalendarView, ymd: string, dir: 1 | -1) =>
  view === 'month' ? shiftMonth(ymd, dir) : ymdOf(msOf(ymd) + dir * (view === 'day' ? 1 : 7) * DAY);

/**
 * Side by side, like Google Calendar: events that overlap share the column's width, each in the
 * first lane free when it starts. Each event's lane, and how many lanes its overlapping group has.
 */
export function lanes(events: { id: string; start: number; end: number }[]) {
  const out = new Map<string, { lane: number; of: number }>();
  let group: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const close = () => {
    for (const g of group) out.set(g.id, { lane: g.lane, of: laneEnds.length });
    group = [];
    laneEnds = [];
    groupEnd = -Infinity;
  };
  for (const e of [...events].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (group.length && e.start >= groupEnd) close();
    let lane = laneEnds.findIndex((end) => end <= e.start);
    if (lane === -1) lane = laneEnds.push(e.end) - 1;
    else laneEnds[lane] = e.end;
    group.push({ id: e.id, lane });
    groupEnd = Math.max(groupEnd, e.end);
  }
  close();
  return out;
}
