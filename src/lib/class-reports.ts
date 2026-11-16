import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { classReportsAdmin } from '@/lib/email-templates';
import { startOfTodayIst } from '@/lib/ist';
import type { Analysis } from '@/lib/meet-notes';

/** Analysed classes (Meet notes) with their batch and teacher, newest first. */
export async function classReports(where: { from: Date; to?: Date }) {
  const classes = await prisma.class.findMany({
    where: { scheduledAt: { gte: where.from, ...(where.to && { lt: where.to }) } },
    select: { id: true, scheduledAt: true, batch: { select: { name: true } } },
    orderBy: { scheduledAt: 'desc' },
  });
  const transcripts = await prisma.classTranscript.findMany({
    where: { classId: { in: classes.map((c) => c.id) }, analysedAt: { not: null } },
    select: { classId: true, teacherId: true, analysis: true },
  });
  const teachers = new Map((await prisma.user.findMany({ where: { id: { in: transcripts.map((t) => t.teacherId) } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  const byClass = new Map(transcripts.filter((t) => t.analysis).map((t) => [t.classId, t]));
  return classes
    .filter((c) => byClass.has(c.id))
    .map((c) => {
      const t = byClass.get(c.id)!;
      return { classId: c.id, at: c.scheduledAt, batch: c.batch.name, teacher: teachers.get(t.teacherId) ?? 'Teacher', a: t.analysis as unknown as Analysis };
    });
}

// After 8 am IST: one email to admins with yesterday's class reports. Each class is claimed once
// (class_alerts_sent, kind "admin-report"), so later runs don't repeat it.
export async function emailAdminClassReports(now = new Date()) {
  const today = startOfTodayIst();
  if (now.getTime() < today.getTime() + 2.5 * 3600e3) return []; // 08:00 IST = 02:30 UTC
  const rows = [];
  for (const r of await classReports({ from: new Date(today.getTime() - 864e5), to: today })) {
    const claimed = await prisma.classAlertSent.createMany({ data: [{ classId: r.classId, kind: 'admin-report', at: r.at }], skipDuplicates: true });
    if (claimed.count === 1) rows.push(r);
  }
  if (!rows.length) return [];
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });
  const m = classReportsAdmin(
    rows.reverse().map((r) => ({ batch: r.batch, teacher: r.teacher, at: r.at, summary: r.a.summary, engagement: r.a.engagement })),
    `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/admin/class-reports`,
  );
  await sendEmails(admins, m.subject, m.html);
  return rows.map((r) => `${r.classId}:admin-report`);
}
