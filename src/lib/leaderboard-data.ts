import { prisma } from '@/lib/prisma';
import type { Activity } from '@/lib/leaderboard';

// Each student's progress (as on their dashboard) in a few grouped queries. The AI class tables
// are additive SQL, so a missing one counts as nothing.
export async function progressFor(studentIds: string[]) {
  const [attended, rated, solved, rooms, doubts, quizzes, homework, posts] = await Promise.all([
    prisma.attendance.groupBy({ by: ['studentId'], where: { studentId: { in: studentIds }, present: true }, _count: true }),
    prisma.classFeedback.groupBy({ by: ['studentId'], where: { studentId: { in: studentIds } }, _count: true }),
    prisma.aiClassAttempt.groupBy({ by: ['studentId'], where: { studentId: { in: studentIds }, solved: true }, _count: true }).catch(() => []),
    prisma.aiClassAttempt
      .findMany({ where: { studentId: { in: studentIds }, lessonId: 'big-day', questionId: { endsWith: '-done' } }, distinct: ['studentId', 'questionId'], select: { studentId: true } })
      .catch(() => []),
    prisma.aiLessonUse.groupBy({ by: ['visitor'], where: { visitor: { in: studentIds.map((id) => `student:${id}`) } }, _count: true }),
    prisma.quizAttempt.groupBy({ by: ['studentId'], where: { studentId: { in: studentIds } }, _count: true }),
    prisma.homeworkSubmission.groupBy({ by: ['studentId'], where: { studentId: { in: studentIds } }, _count: true }),
    prisma.batchPost.groupBy({ by: ['authorId'], where: { authorId: { in: studentIds } }, _count: true }),
  ]);
  const count = (rows: { studentId: string; _count: number }[], id: string) => rows.find((r) => r.studentId === id)?._count ?? 0;
  return new Map<string, Activity>(
    studentIds.map((id) => [
      id,
      {
        classesAttended: count(attended, id),
        classesRated: count(rated, id),
        puzzlesSolved: count(solved, id),
        bigDayRooms: rooms.filter((r) => r.studentId === id).length,
        doubtsAsked: doubts.find((d) => d.visitor === `student:${id}`)?._count ?? 0,
        quizzesTaken: count(quizzes, id),
        homeworkSubmitted: count(homework, id),
        postsWritten: posts.find((p) => p.authorId === id)?._count ?? 0,
      },
    ]),
  );
}
