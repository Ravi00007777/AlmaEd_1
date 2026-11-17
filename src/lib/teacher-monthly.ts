import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { teacherMonthly } from '@/lib/email-templates';
import { lastMonth, monthLabel, monthRange } from '@/lib/monthly-report';
import { teacherRows } from '@/lib/reports';
import { classesForStats } from '@/lib/teacher-stats';
import type { Analysis } from '@/lib/meet-notes';

const PER_RUN = 5; // emails a cron run
const DAYS = 7; // sent in the first week of the month, after 8 am IST

/**
 * Each teacher's month, emailed once in the first week of the next: classes, attendance, notes,
 * recordings, rating and class health, with what went well and what to work on from their AI
 * class reports. Claimed per teacher and month (app_settings key teacherMonthly:<month>:<id>).
 */
export async function emailTeacherMonthly(now = new Date()) {
  const ist = new Date(now.getTime() + 330 * 60e3);
  if (ist.getUTCDate() > DAYS || ist.getUTCHours() < 8) return [];
  const month = lastMonth(now);
  const [start, end] = monthRange(month);
  const rows = teacherRows(await classesForStats(start, end), now);
  const teachers = await prisma.user.findMany({ where: { id: { in: [...rows.keys()] }, role: 'TEACHER', isActive: true }, select: { id: true, name: true, email: true, altEmails: true } });
  const sent = await prisma.appSetting.findMany({ where: { key: { in: teachers.map((t) => `teacherMonthly:${month}:${t.id}`) } }, select: { key: true } });
  const done = new Set(sent.map((s) => s.key));
  const out: string[] = [];
  for (const t of teachers.filter((t) => !done.has(`teacherMonthly:${month}:${t.id}`)).slice(0, PER_RUN)) {
    const claimed = await prisma.appSetting.createMany({ data: [{ key: `teacherMonthly:${month}:${t.id}`, value: now.toISOString() }], skipDuplicates: true });
    if (claimed.count !== 1) continue;
    const reports = await prisma.classTranscript.findMany({
      where: { teacherId: t.id, analysedAt: { gte: start, lt: new Date(end.getTime() + 864e5) } },
      select: { analysis: true },
      orderBy: { analysedAt: 'desc' },
    });
    const a = reports.map((r) => r.analysis as unknown as Analysis | null).filter(Boolean) as Analysis[];
    const top = (xs: string[], n: number) => [...new Set(xs)].slice(0, n);
    const m = teacherMonthly(t.name, monthLabel(month), rows.get(t.id)!, {
      reports: a.length,
      strengths: top(a.flatMap((x) => x.strengths ?? []), 3),
      improve: top(a.flatMap((x) => x.improve ?? []), 5),
    });
    await sendEmails([t], m.subject, m.html);
    out.push(`${t.id}:teacher-month`);
  }
  return out;
}
