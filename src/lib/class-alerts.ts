// Extra class reminders by email: a day, an hour and 10 minutes before (the WhatsApp relay's
// 30-minute and 2-minute ones are separate and unchanged). Each goes out when the cron run falls
// inside its window; a missed window is skipped rather than sent late with the wrong wording.
export const ALERTS = [
  { kind: '1d', after: 22 * 60, upTo: 24 * 60, label: 'tomorrow' },
  { kind: '1h', after: 45, upTo: 60, label: 'in about an hour' },
  { kind: '10m', after: 0, upTo: 10, label: 'in about 10 minutes' },
] as const;
export type AlertKind = (typeof ALERTS)[number]['kind'];

// The alert due for a class `minutes` away, if any.
export const alertDue = (minutes: number) => ALERTS.find((a) => minutes > a.after && minutes <= a.upTo) ?? null;
