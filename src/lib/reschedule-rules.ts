import { prisma } from '@/lib/prisma';
import { MAX_DAYS_AHEAD, MIN_NOTICE_HOURS } from '@/lib/reschedule';

// Admin → Reschedules: students whose class moves admin approves. An AppSetting per student, there only while on.
export const ADMIN_ONLY_PREFIX = 'reschedule.adminOnly:';

export async function adminOnlyStudents() {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: ADMIN_ONLY_PREFIX } }, select: { key: true } });
  return new Set(rows.map((r) => r.key.slice(ADMIN_ONLY_PREFIX.length)));
}

// Admin → Reschedules → Rules (like Wise's scheduling settings): how much notice students and
// teachers must give to move a class and students to cancel one, how far ahead a class can move,
// whether students may cancel their own one-to-one classes, and whether a late cancellation is
// allowed at the cost of a class credit. AppSettings, there only while changed from the default.
export const SCHEDULE_KEYS = {
  noticeHours: 'schedule.noticeHours',
  daysAhead: 'schedule.daysAhead',
  noStudentCancel: 'schedule.noStudentCancel',
  lateCancelCharge: 'schedule.lateCancelCharge',
  lateAlertMinutes: 'schedule.lateAlertMinutes',
} as const;
export type ScheduleRules = { noticeHours: number; daysAhead: number; studentCancel: boolean; lateCancelCharge: boolean; lateAlertMinutes: number };
// Minutes after the start time before admin is told a class hasn't been started (like Wise's
// "Session not started notification"); 0 turns the alert off.
export const LATE_ALERT_MINUTES = 5;
export const clampLateAlert = (m: number) => (Number.isFinite(m) ? Math.min(25, Math.max(0, Math.round(m))) : LATE_ALERT_MINUTES);

/** Clamped so a typo can't make moving impossible or unlimited. */
export const clampRules = (noticeHours: number, daysAhead: number) => ({
  noticeHours: Number.isFinite(noticeHours) ? Math.min(72, Math.max(0, Math.round(noticeHours))) : MIN_NOTICE_HOURS,
  daysAhead: Number.isFinite(daysAhead) ? Math.min(365, Math.max(7, Math.round(daysAhead))) : MAX_DAYS_AHEAD,
});

export async function scheduleRules(): Promise<ScheduleRules> {
  const rows = new Map((await prisma.appSetting.findMany({ where: { key: { in: Object.values(SCHEDULE_KEYS) } }, select: { key: true, value: true } })).map((r) => [r.key, r.value]));
  const n = (k: string, d: number) => (rows.has(k) ? Number(rows.get(k)) : d);
  return {
    ...clampRules(n(SCHEDULE_KEYS.noticeHours, MIN_NOTICE_HOURS), n(SCHEDULE_KEYS.daysAhead, MAX_DAYS_AHEAD)),
    studentCancel: !rows.has(SCHEDULE_KEYS.noStudentCancel),
    lateCancelCharge: rows.has(SCHEDULE_KEYS.lateCancelCharge),
    lateAlertMinutes: clampLateAlert(n(SCHEDULE_KEYS.lateAlertMinutes, LATE_ALERT_MINUTES)),
  };
}
