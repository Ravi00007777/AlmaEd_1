// Dates on server-rendered pages: the server runs in UTC on Vercel, while every user is in India.
export const formatIst = (date: Date | string) =>
  `${new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`;

// The same instant split for display: "Tue, 29 Sept" and "5:30 pm".
export const formatIstDay = (date: Date | string) =>
  new Date(date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
export const formatIstTime = (date: Date | string) =>
  new Date(date).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });

// "Today", "Tomorrow", else formatIstDay — the calendar day in IST, not 24-hour windows.
export const formatIstDayLabel = (date: Date | string, now = new Date()) => {
  const istDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const day = istDate(new Date(date));
  if (day === istDate(now)) return 'Today';
  if (day === istDate(new Date(now.getTime() + 24 * 3600e3))) return 'Tomorrow';
  return formatIstDay(date);
};

// Midnight IST today, as an instant: class lists start here, so today's classes still show.
export const startOfTodayIst = () => {
  const IST_MS = 330 * 60 * 1000;
  const day = 24 * 3600e3;
  return new Date(Math.floor((Date.now() + IST_MS) / day) * day - IST_MS);
};

// The calendar's week: Monday 00:00 IST of the week holding `ymd` ("2026-11-12"), else this week.
export const istWeekStart = (ymd?: string, now = new Date()): Date => {
  const IST_MS = 330 * 60 * 1000;
  const day = 24 * 3600e3;
  const base = ymd && /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? new Date(`${ymd}T00:00:00+05:30`) : new Date(Math.floor((now.getTime() + IST_MS) / day) * day - IST_MS);
  if (Number.isNaN(base.getTime())) return istWeekStart(undefined, now);
  const sinceMonday = (new Date(base.getTime() + IST_MS).getUTCDay() + 6) % 7;
  return new Date(base.getTime() - sinceMonday * day);
};

// "2026-11-12" for an instant, by the IST calendar.
export const istYmd = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** A class time in someone's own time zone, e.g. "Sat, 7:30 am your time"; null for India's or none. */
export const zoneTime = (date: Date | string, tz?: string | null) =>
  tz && tz !== 'Asia/Kolkata' ? `${new Date(date).toLocaleString('en-IN', { timeZone: tz, weekday: 'short', hour: 'numeric', minute: '2-digit' })} your time` : null;
