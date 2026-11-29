import { prisma } from '@/lib/prisma';

// A student's own time zone, like Wise's time zone support: families abroad also see class times in
// it, on their pages and in their reminder emails (zoneTime in lib/ist.ts). app_settings
// `timeZone:<userId>`; unset means India's, as before.
const key = (userId: string) => `timeZone:${userId}`;
// India first. Node lists India as its old name, Asia/Calcutta; AlmaEd uses Asia/Kolkata everywhere.
export const ZONES = ['Asia/Kolkata', ...Intl.supportedValuesOf('timeZone').filter((z) => z !== 'Asia/Calcutta' && z !== 'Asia/Kolkata')];

/** Each user's time zone, for those who set one. */
export async function timeZonesOf(userIds: string[]) {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: userIds.map(key) } } });
  return new Map(rows.map((r) => [r.key.slice('timeZone:'.length), r.value]));
}

/** Saves it; India's (or anything unknown) clears it. */
export async function setTimeZone(userId: string, tz: string) {
  if (tz === 'Asia/Kolkata' || !ZONES.includes(tz)) await prisma.appSetting.deleteMany({ where: { key: key(userId) } });
  else await prisma.appSetting.upsert({ where: { key: key(userId) }, create: { key: key(userId), value: tz }, update: { value: tz } });
}

/** The one zone every student shares (for an email to the whole family list), else null. */
export const sharedZone = (zones: Map<string, string>, studentIds: string[]) => {
  const all = new Set(studentIds.map((id) => zones.get(id) ?? null));
  return all.size === 1 ? [...all][0] : null;
};
