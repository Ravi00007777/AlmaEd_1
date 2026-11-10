// Teacher availability: weekly free hours ("HH:MM", IST) and who is free for a class at a time.
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const toMin = (hhmm: string) => {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};

type Window = { teacherId: string; weekday: number; start: string; end: string };
type Busy = { teacherId: string; weekday: number; time: string };

// Teachers whose free hours cover [time, time + minutes) on `weekday` and who have no batch
// class (each `classMinutes` long) overlapping it.
export function freeTeachers(windows: Window[], busy: Busy[], weekday: number, time: string, minutes: number, classMinutes = 60) {
  const from = toMin(time);
  const to = from + minutes;
  const covered = new Set(windows.filter((w) => w.weekday === weekday && toMin(w.start) <= from && toMin(w.end) >= to).map((w) => w.teacherId));
  for (const b of busy) {
    const s = toMin(b.time);
    if (b.weekday === weekday && s < to && s + classMinutes > from) covered.delete(b.teacherId);
  }
  return covered;
}
