import { prisma } from '@/lib/prisma';
import { aiReportText } from '@/lib/ai-report-draft';
import { lastMonth } from '@/lib/monthly-report';
import { reportFacts } from '@/lib/monthly-report-data';

const PER_RUN = 2; // AI calls a run, to stay inside cron-job.org's 30 s
const DAYS = 7; // drafted in the first week of the month, so a late cron still gets to everyone

/** In the first week of a month (IST): AI drafts of last month's report for students who had classes, a few a run. */
export async function makeReportDrafts(now = new Date()) {
  const day = Number(now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(8, 10));
  if (day > DAYS) return [];
  const month = lastMonth(now);
  const students = await prisma.user.findMany({
    where: {
      role: 'STUDENT',
      isActive: true,
      batchMemberships: { some: { batch: { archivedAt: null } } },
      progressReports: { none: { month } },
    },
    select: { id: true },
  });
  const drafted = new Set((await prisma.reportDraft.findMany({ where: { month }, select: { studentId: true } })).map((d) => d.studentId));
  const todo = students.filter((s) => !drafted.has(s.id));
  if (!todo.length) return [];
  const facts = await reportFacts(todo.map((s) => s.id), month);
  const made: string[] = [];
  for (const s of todo.filter((s) => facts.get(s.id)!.classesHeld > 0).slice(0, PER_RUN)) {
    const r = await aiReportText(s.id, month);
    if (!r.text) continue;
    await prisma.reportDraft.upsert({ where: { studentId_month: { studentId: s.id, month } }, create: { studentId: s.id, month, body: r.text }, update: {} });
    made.push(`${s.id}:report`);
  }
  return made;
}
