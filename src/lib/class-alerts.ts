// The class reminder email: one, 30 minutes before (the WhatsApp relay sends its own at the same
// time). A class first seen inside the window (added or moved late, or a missed cron run) still gets
// it once before it starts, so the wording gives the minutes actually left.
export const ALERT_MINUTES = 30;

// The alert due for a class `minutes` away, if any.
export function alertDue(minutes: number) {
  if (!(minutes > 0 && minutes <= ALERT_MINUTES)) return null;
  const n = Math.max(1, Math.round(minutes));
  return { kind: '30m', label: `in ${n} minute${n === 1 ? '' : 's'}` };
}
