import { prisma } from '@/lib/prisma';

// Admin → Reschedules: students whose class moves admin approves. An AppSetting per student, there only while on.
export const ADMIN_ONLY_PREFIX = 'reschedule.adminOnly:';

export async function adminOnlyStudents() {
  const rows = await prisma.appSetting.findMany({ where: { key: { startsWith: ADMIN_ONLY_PREFIX } }, select: { key: true } });
  return new Set(rows.map((r) => r.key.slice(ADMIN_ONLY_PREFIX.length)));
}
