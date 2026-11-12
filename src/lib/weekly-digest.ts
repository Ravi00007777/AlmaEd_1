import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { istWeekStart, istYmd } from '@/lib/ist';
import { weeklyDigest } from '@/lib/email-templates';

const SEND_FROM_HOUR = 18; // Sunday 6 pm IST
const PER_RUN = 25; // a few runs of the 5-minute cron cover everyone

/** The week ("2026-11-09", its Monday) to send now, or null: Sundays from 6 pm IST. */
export function digestWeek(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60e3);
  if (ist.getUTCDay() !== 0 || ist.getUTCHours() < SEND_FROM_HOUR) return null;
  return istYmd(istWeekStart(undefined, now));
}

/** Sunday evening: each active student's family hears about the week, once. */
export async function sendWeeklyDigests(now = new Date()) {
  const week = digestWeek(now);
  if (!week) return [];
  const from = new Date(now.getTime() - 7 * 864e5);
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT', isActive: true, trialEndsAt: null, batchMemberships: { some: { batch: { archivedAt: null } } }, weeklyDigests: { none: { week } } },
    select: { id: true, name: true, email: true, altEmails: true, batchMemberships: { where: { batch: { archivedAt: null } }, select: { batchId: true } } },
    take: PER_RUN,
  });
  const sent: string[] = [];
  for (const s of students) {
    // Claimed first, so two runs can't both send it.
    const claimed = await prisma.weeklyDigest.createMany({ data: [{ studentId: s.id, week }], skipDuplicates: true });
    if (claimed.count !== 1) continue;
    const batchId = { in: s.batchMemberships.map((m) => m.batchId) };
    const [past, next, homework, quizzes] = await Promise.all([
      prisma.class.findMany({
        where: { batchId, scheduledAt: { gte: from, lte: now }, status: { in: ['SCHEDULED', 'COMPLETED'] } },
        select: { scheduledAt: true, attendance: { where: { studentId: s.id }, select: { present: true } }, note: { select: { covered: true, homework: true } } },
        orderBy: { scheduledAt: 'asc' },
      }),
      prisma.class.findMany({ where: { batchId, status: 'SCHEDULED', scheduledAt: { gt: now, lte: new Date(now.getTime() + 7 * 864e5) } }, select: { scheduledAt: true }, orderBy: { scheduledAt: 'asc' } }),
      prisma.homeworkSubmission.findMany({ where: { studentId: s.id, markedAt: { gte: from } }, select: { marks: true, maxMarks: true, resource: { select: { title: true } } } }),
      prisma.quizAttempt.findMany({ where: { studentId: s.id, createdAt: { gte: from } }, select: { score: true, total: true, quiz: { select: { title: true } } } }),
    ]);
    if (past.length === 0 && next.length === 0) continue;
    const marked = past.filter((c) => c.attendance.length);
    const m = weeklyDigest(s.name, {
      classes: past.length,
      attended: marked.filter((c) => c.attendance[0].present).length,
      marked: marked.length,
      covered: past.flatMap((c) => (c.note?.covered ? [c.note.covered] : [])),
      homework: past.flatMap((c) => (c.note?.homework ? [c.note.homework] : [])),
      marks: [...homework.map((h) => `${h.resource.title}: ${h.marks}/${h.maxMarks}`), ...quizzes.map((q) => `${q.quiz.title} (quiz): ${q.score}/${q.total}`)],
      upcoming: next.map((c) => c.scheduledAt),
    });
    await sendEmails([s], m.subject, m.html);
    sent.push(`${s.id}:digest`);
  }
  return sent;
}
