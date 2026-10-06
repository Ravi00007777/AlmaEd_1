import { formatIstDay, formatIstTime } from './ist';

// WhatsApp messages about a batch's schedule. The site writes each one to WaNotice; the relay
// (almaed repo) sends it to every student group of the batch and straight to the teacher.

type Cls = { scheduledAt: Date; topic?: string | null; meetLink?: string | null };

const when = (d: Date) => `${formatIstDay(d)}, ${formatIstTime(d)} IST`;
const sign = '\n\nTeam AlmaED';

function line(c: Cls, batchLink: string) {
  return [`🗓 ${when(c.scheduledAt)}`, ...(c.topic ? [`📖 Topic: ${c.topic}`] : []), `🔗 Join: ${c.meetLink || batchLink}`].join('\n');
}

export const classAddedText = (batch: string, c: Cls, batchLink: string) =>
  `📚 *New class scheduled: ${batch}*\n\n${line(c, batchLink)}\n\nPlease join a few minutes early.${sign}`;

export const classMovedText = (batch: string, from: Date, c: Cls, batchLink: string) =>
  `🔁 *Class rescheduled: ${batch}*\n\nThe class on ${when(from)} has moved to:\n${line(c, batchLink)}${sign}`;

export const classCancelledText = (batch: string, at: Date) =>
  `❌ *Class cancelled: ${batch}*\n\nThe class on ${when(at)} will not take place.${sign}`;

/** The batch's upcoming classes in one message, after a weekly slot is added or the sheet is synced. */
export function scheduleText(batch: string, classes: Cls[], batchLink: string) {
  const list = classes.map((c) => line(c, batchLink)).join('\n\n');
  return `📅 *Class schedule: ${batch}*\n\nYour upcoming classes:\n\n${list}\n\nPlease join a few minutes early.${sign}`;
}
