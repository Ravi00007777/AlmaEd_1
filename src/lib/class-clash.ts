import { prisma } from '@/lib/prisma';
import { dayBlocked } from '@/lib/availability';
import { istYmd } from '@/lib/ist';

const HOUR = 3600e3;

// The teacher's other scheduled classes within an hour of `to` (any batch of theirs, or ones they take).
export const clashesFor = async (teacherId: string, classId: string | null, to: Date) =>
  (
    await prisma.class.findMany({
      where: {
        ...(classId ? { id: { not: classId } } : {}),
        status: 'SCHEDULED',
        scheduledAt: { gt: new Date(to.getTime() - HOUR), lt: new Date(to.getTime() + HOUR) },
        OR: [{ takenById: teacherId }, { takenById: null, batch: { teacherId } }],
      },
      select: { scheduledAt: true },
    })
  ).map((c) => c.scheduledAt);

// A holiday or the teacher's leave on the new day.
export const blockedDay = async (teacherId: string, to: Date) => {
  const ymd = istYmd(to);
  const [holidays, leaves] = await Promise.all([
    prisma.holiday.findMany({ where: { date: ymd } }),
    prisma.teacherLeave.findMany({ where: { teacherId, from: { lte: ymd }, to: { gte: ymd } } }),
  ]);
  const why = dayBlocked(ymd, teacherId, holidays, leaves);
  return why && `That day is blocked (${why}).`;
};

/** Why a class can't be put at `to` for this teacher, or null. */
export async function clashProblem(teacherId: string, classId: string | null, to: Date) {
  if ((await clashesFor(teacherId, classId, to)).length) return 'The teacher has another class within an hour of that time.';
  return blockedDay(teacherId, to);
}
