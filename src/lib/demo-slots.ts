import { dayBlocked, freeTeachers, toMin } from '@/lib/availability';
import { istYmd } from '@/lib/ist';

type Window = { teacherId: string; weekday: number; start: string; end: string };
type Busy = { teacherId: string; weekday: number; time: string };
type Leave = { teacherId: string; from: string; to: string };

const pad = (n: number) => String(n).padStart(2, '0');

// Hour-long demo slots on the hour over the next `days` IST days (from tomorrow) where at least
// one teacher's free hours cover it, no batch slot overlaps, and it isn't a holiday or their leave.
// ponytail: weekly slots only, not one-off classes; admin confirms each request anyway.
export function demoSlots(windows: Window[], busy: Busy[], holidays: { date: string; name: string }[], leaves: Leave[], now = new Date(), days = 14) {
  const out: Date[] = [];
  const today = new Date(`${istYmd(now)}T00:00:00+05:30`);
  for (let d = 1; d <= days; d++) {
    const day = new Date(today.getTime() + d * 864e5);
    const ymd = istYmd(day);
    const weekday = new Date(`${ymd}T12:00:00Z`).getUTCDay();
    for (let h = 0; h < 24; h++) {
      const time = `${pad(h)}:00`;
      const free = [...freeTeachers(windows, busy, weekday, time, 60)].filter((t) => !dayBlocked(ymd, t, holidays, leaves));
      if (free.length) out.push(new Date(day.getTime() + toMin(time) * 60e3));
    }
  }
  return out;
}
