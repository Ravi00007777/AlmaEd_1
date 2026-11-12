// Unpaid fee requests get a reminder email every few days, a few times at most.
export const REMIND_EVERY_DAYS = 3;
export const MAX_REMINDERS = 3;
const DAY = 864e5;

/** Is a reminder due for a fee request made at `createdAt`, reminded at `sent`? With a due date, the first comes the day after it. */
export function feeReminderDue(createdAt: Date, sent: Date[], now = new Date(), dueAt?: Date | null) {
  if (sent.length >= MAX_REMINDERS) return false;
  if (dueAt && !sent.length) return now.getTime() >= dueAt.getTime() + DAY;
  const last = Math.max(createdAt.getTime(), ...sent.map((d) => d.getTime()));
  return now.getTime() - last >= REMIND_EVERY_DAYS * DAY;
}
