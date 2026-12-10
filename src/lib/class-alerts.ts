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

// A class cancelled (or brought back) more than 30 minutes ahead goes quietly: its reminder hasn't
// gone out, so nobody is told. Closer in, the reminder may have, so the teacher and families hear.
export function quietCancel(at: Date, now = new Date()) {
  return at.getTime() - now.getTime() > ALERT_MINUTES * 60e3;
}

// Class reminder email kinds in class_alerts_sent: 30m now, 4h/1h/10m before 2026-12-05.
const EMAIL_KINDS = ['30m', '10m', '1h', '4h'];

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
  if (c.whatsapp && !got((k) => k.startsWith('wa-'))) missed.push('WhatsApp');
  return missed;
}
