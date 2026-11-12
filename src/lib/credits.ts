import { prisma } from '@/lib/prisma';
import { classEnded } from '@/lib/class-status';

export const LOW_CREDITS = 2;

// Classes left: every pack's classes, less the classes that ended since the first pack.
export function creditsLeft(packs: { classes: number; createdAt: Date }[], classes: { status: string; scheduledAt: Date }[], now = new Date()) {
  if (packs.length === 0) return null;
  const since = Math.min(...packs.map((p) => p.createdAt.getTime()));
  const bought = packs.reduce((n, p) => n + p.classes, 0);
  const used = classes.filter((c) => c.scheduledAt.getTime() >= since && classEnded(c, now)).length;
  return { bought, used, left: bought - used };
}

/** Balances for every student with a pack (or just `studentIds`). */
export async function creditBalances(studentIds?: string[]) {
  const packs = await prisma.creditPack.findMany({ where: studentIds ? { studentId: { in: studentIds } } : {}, orderBy: { createdAt: 'asc' } });
  const ids = [...new Set(packs.map((p) => p.studentId))];
  if (ids.length === 0) return new Map<string, { bought: number; used: number; left: number; latest: (typeof packs)[number] }>();
  const since = new Date(Math.min(...packs.map((p) => p.createdAt.getTime())));
  const classes = await prisma.class.findMany({
    where: { scheduledAt: { gte: since, lte: new Date() }, status: { in: ['SCHEDULED', 'COMPLETED'] }, batch: { students: { some: { studentId: { in: ids } } } } },
    select: { status: true, scheduledAt: true, batch: { select: { students: { select: { studentId: true } } } } },
  });
  return new Map(
    ids.map((id) => {
      const mine = packs.filter((p) => p.studentId === id);
      const r = creditsLeft(mine, classes.filter((c) => c.batch.students.some((s) => s.studentId === id)))!;
      return [id, { ...r, latest: mine[mine.length - 1] }];
    }),
  );
}
