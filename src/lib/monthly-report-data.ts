import { prisma } from '@/lib/prisma';
import { MISCONCEPTIONS } from '@/lib/big-day';
import { monthRange, type ReportFacts } from '@/lib/monthly-report';

/** Each student's facts for the month (IST), from the rows the site already keeps. */
export async function reportFacts(studentIds: string[], month: string): Promise<Map<string, ReportFacts>> {
  const [start, end] = monthRange(month);
  const until = new Date(Math.min(end.getTime(), Date.now()));
  const memberships = await prisma.batchStudent.findMany({ where: { studentId: { in: studentIds } }, select: { studentId: true, batchId: true } });
  // The AI class tables are additive SQL, so a missing one counts as nothing.
  const [classes, attempts, doubts] = await Promise.all([
    prisma.class.findMany({
      where: { batchId: { in: memberships.map((m) => m.batchId) }, scheduledAt: { gte: start, lt: until }, status: { in: ['SCHEDULED', 'COMPLETED'] } },
      select: { batchId: true, topic: true, attendance: { select: { studentId: true, present: true } } },
      orderBy: { scheduledAt: 'asc' },
    }),
    prisma.aiClassAttempt
      .findMany({ where: { studentId: { in: studentIds }, startedAt: { gte: start, lt: end } }, select: { studentId: true, lessonId: true, questionId: true, solved: true, misconceptions: true } })
      .catch(() => []),
    prisma.aiLessonUse.findMany({ where: { visitor: { in: studentIds.map((id) => `student:${id}`) }, createdAt: { gte: start, lt: end } }, select: { visitor: true } }),
  ]);

  return new Map(
    studentIds.map((id) => {
      const batches = new Set(memberships.filter((m) => m.studentId === id).map((m) => m.batchId));
      const held = classes.filter((c) => batches.has(c.batchId));
      const marks = held.map((c) => c.attendance.find((a) => a.studentId === id));
      const mine = attempts.filter((a) => a.studentId === id);
      const slips = new Map<string, number>();
      for (const a of mine) for (const m of a.misconceptions) slips.set(m, (slips.get(m) ?? 0) + 1);
      return [
        id,
        {
          classesHeld: held.length,
          marked: marks.filter(Boolean).length,
          attended: marks.filter((m) => m?.present).length,
          // Topics of the classes they didn't miss.
          topics: [...new Set(held.filter((_, i) => marks[i]?.present !== false).flatMap((c) => (c.topic ? [c.topic] : [])))],
          puzzlesSolved: mine.filter((a) => a.solved && !a.questionId.endsWith('-done')).length,
          roomsDone: new Set(mine.filter((a) => a.lessonId === 'big-day' && a.questionId.endsWith('-done')).map((a) => a.questionId)).size,
          doubtsAsked: doubts.filter((d) => d.visitor === `student:${id}`).length,
          slips: [...slips]
            .sort((a, b) => b[1] - a[1])
            .map(([m]) => MISCONCEPTIONS[m as keyof typeof MISCONCEPTIONS] ?? m.replace(/-/g, ' ')),
        },
      ];
    }),
  );
}
