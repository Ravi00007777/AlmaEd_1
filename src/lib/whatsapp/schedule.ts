// When a class's follow-ups are due, in India Standard Time.
const HOUR = 3600e3;
const IST = 330 * 60e3; // India has no daylight saving, so a fixed offset is exact

export const SLA_HOURS = Number(process.env.WHATSAPP_SLA_HOURS ?? 24);
export const GAP_HOURS = Number(process.env.WHATSAPP_REMINDER_GAP_HOURS ?? 12);
const TEST_HOUR_IST = Number(process.env.WHATSAPP_TEST_HOUR_IST ?? 11);

/** Notes are due SLA hours after the class starts. */
export const notesDueAt = (scheduledAt: Date, slaHours = SLA_HOURS) => scheduledAt.getTime() + slaHours * HOUR;

/**
 * The weekly test is the first Sunday strictly after the class, at
 * TEST_HOUR_IST; its result is due SLA hours after that.
 */
export function resultDueAt(scheduledAt: Date, slaHours = SLA_HOURS, testHourIst = TEST_HOUR_IST): number {
  const ist = new Date(scheduledAt.getTime() + IST);
  const daysToSunday = 7 - ist.getUTCDay(); // Sunday -> next week, Saturday -> tomorrow
  const testAt = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() + daysToSunday, testHourIst) - IST;
  return testAt + slaHours * HOUR;
}
