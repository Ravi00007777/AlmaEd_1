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

// A morning class (starting before noon, IST) also gets a reminder the evening before, from 8:30 pm
// (so it's there before 9), sent late until 11 pm if a run was missed or the class was added then.
// Kind 'night' for the email, 'wa-night' for the relay's WhatsApp. ponytail: fixed times; make them
// settings if admin ever wants to change them.
export const NIGHT_FROM = '20:30';
export const NIGHT_TO = '23:00';
const ist = (d: Date) => new Date(d.getTime() + 330 * 60e3).toISOString(); // "YYYY-MM-DDTHH:MM…" in IST

/** Whether it's 8:30-11 pm IST, when the evening-before reminders go. */
export function nightWindow(now = new Date()) {
  const time = ist(now).slice(11, 16);
  return time >= NIGHT_FROM && time < NIGHT_TO;
}

/** Whether `at` (a class) gets its evening-before reminder now: tomorrow before noon, and it's 8:30-11 pm, IST. */
export function nightDue(at: Date, now = new Date()) {
  if (!nightWindow(now)) return false;
  const tomorrow = ist(new Date(now.getTime() + 864e5)).slice(0, 10);
  const a = ist(at);
  return a.slice(0, 10) === tomorrow && a.slice(11, 16) < '12:00';
}

// A class cancelled (or brought back) more than 30 minutes ahead goes quietly: its reminder hasn't
// gone out, so nobody is told. Closer in, the reminder may have, so the teacher and families hear.
export function quietCancel(at: Date, now = new Date()) {
  return at.getTime() - now.getTime() > ALERT_MINUTES * 60e3;
}

// The before-the-class reminder kinds in class_alerts_sent: 30m now, 4h/1h/10m before 2026-12-05;
// the relay's are wa-*. The evening-before ones (night, wa-night) don't count: they aren't the one
// that says the class is starting.
const EMAIL_KINDS = ['30m', '10m', '1h', '4h'];
export const WA_KINDS = EMAIL_KINDS.map((k) => `wa-${k}`);

/**
 * The class reminders that never went out for a class that has started: 'email', and 'WhatsApp'
 * when the batch's "Send reminders" is on (the relay's wa-* kinds). Only claims for the class's
 * current time count. A class added under 5 minutes before its start was never due one.
 */
export function missedChannels(c: { scheduledAt: Date; createdAt: Date; whatsapp: boolean; sent: { kind: string; at: Date }[] }) {
  if (c.scheduledAt.getTime() - c.createdAt.getTime() < 5 * 60e3) return [];
  const got = (is: (kind: string) => boolean) => c.sent.some((s) => is(s.kind) && s.at.getTime() === c.scheduledAt.getTime());
  const missed: ('email' | 'WhatsApp')[] = [];
  if (!got((k) => EMAIL_KINDS.includes(k))) missed.push('email');
  if (c.whatsapp && !got((k) => WA_KINDS.includes(k))) missed.push('WhatsApp');
  return missed;
}
