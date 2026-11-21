import { prisma } from '@/lib/prisma';
import { lateMinutes, ON_TIME_MINUTES } from '@/lib/class-reports';
import type { Analysis } from '@/lib/meet-notes';

/** Classes held in [start, end) with what teacherRows (lib/reports.ts) needs, plus each AI class report's health score and whether the teacher joined on time. */
export async function classesForStats(start: Date, end: Date) {
  const raw = await prisma.class.findMany({
    where: { scheduledAt: { gte: start, lt: end }, status: { in: ['SCHEDULED', 'COMPLETED'] } },
    select: {
      id: true,
      status: true,
      scheduledAt: true,
      takenById: true,
      batch: { select: { teacherId: true } },
      attendance: { select: { studentId: true, present: true } },
      feedback: { select: { studentId: true, stars: true } },
      note: { select: { classId: true } },
      location: { select: { classId: true } },
      recording: { select: { status: true } },
    },
  });
  const reports = await prisma.classTranscript.findMany({ where: { classId: { in: raw.map((c) => c.id) }, analysedAt: { not: null } }, select: { classId: true, analysis: true } });
  const byClass = new Map(reports.map((t) => [t.classId, t.analysis as Pick<Analysis, 'score' | 'joinedAt'> | null]));
  return raw.map((c) => {
    const a = byClass.get(c.id);
    const late = a ? lateMinutes(a, c.scheduledAt) : null;
    return { ...c, health: a?.score ?? null, onTime: late == null ? null : late <= ON_TIME_MINUTES };
  });
}
