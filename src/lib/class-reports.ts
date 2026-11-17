import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { classCritical, classReportsAdmin, classSummaryFamily, lateClasses } from '@/lib/email-templates';
import { batchEmails } from '@/lib/batch-emails';
import { startOfTodayIst } from '@/lib/ist';
import type { Analysis } from '@/lib/meet-notes';
import { scheduleRules } from '@/lib/reschedule-rules';

const site = () => (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
const admins = () => prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });

// Class health bands, worst first: Critical (look today), Review (this week), Monitor, Healthy.
export const BANDS = ['Critical', 'Review', 'Monitor', 'Healthy'] as const;
export type Band = (typeof BANDS)[number];
/** The class's band from its score and flags; null for reports made before scores. */
export function band(a: Pick<Analysis, 'score' | 'flags'>): Band | null {
  if (a.score == null) return null;
  const f = a.flags ?? [];
  if (f.some((x) => x.level === 'critical')) return 'Critical';
  if (a.score < 60 || f.some((x) => x.level === 'review')) return 'Review';
  if (a.score < 80 || f.length) return 'Monitor';
  return 'Healthy';
}

/** A Critical class: admins hear the same hour, not the next morning. Once per class. */
export async function emailCriticalClass(classId: string, a: Analysis) {
  const cls = await prisma.class.findUnique({ where: { id: classId }, select: { scheduledAt: true, batch: { select: { name: true, teacher: { select: { name: true } } } } } });
  if (!cls) return;
  const claimed = await prisma.classAlertSent.createMany({ data: [{ classId, kind: 'critical', at: cls.scheduledAt }], skipDuplicates: true });
  if (claimed.count !== 1) return;
  const m = classCritical(cls.batch.name, cls.batch.teacher.name, cls.scheduledAt, a.flags ?? [], `${site()}/admin/class-reports`);
  await sendEmails(await admins(), m.subject, m.html);
}

// Admin turns this on (Class reports page) once families have agreed to AI notes of classes.
export const FAMILY_SUMMARY_KEY = 'email.familyClassSummary';
/** The family's short class summary: what was taught, homework, how the child took part. No tips or flags. */
export async function emailFamilySummary(classId: string, a: Analysis) {
  if ((await prisma.appSetting.findUnique({ where: { key: FAMILY_SUMMARY_KEY } }))?.value !== 'on') return;
  const cls = await prisma.class.findUnique({
    where: { id: classId },
    select: {
      scheduledAt: true,
      batch: { select: { name: true, teacherEmails: true, familyEmails: true, teacher: { select: { email: true, altEmails: true } }, students: { select: { student: { select: { name: true, email: true, altEmails: true, isActive: true } } } } } },
    },
  });
  if (!cls) return;
  const claimed = await prisma.classAlertSent.createMany({ data: [{ classId, kind: 'family-summary', at: cls.scheduledAt }], skipDuplicates: true });
  if (claimed.count !== 1) return;
  const names = cls.batch.students.map((s) => s.student).filter((s) => s.isActive).map((s) => s.name);
  const m = classSummaryFamily(names, cls.scheduledAt, a);
  await sendEmails(batchEmails(cls.batch).family.map((email) => ({ email })), m.subject, m.html);
}

/**
 * Online classes past their time by admin's late-alert minutes (Admin → Reschedules → Rules, 5 by
 * default, up to 30 past) that nobody started with "Start class and recording": one email to admins.
 */
export async function alertLateClasses(now = new Date()) {
  const { lateAlertMinutes } = await scheduleRules();
  if (!lateAlertMinutes) return [];
  const late = await prisma.class.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gte: new Date(now.getTime() - 30 * 60e3), lte: new Date(now.getTime() - lateAlertMinutes * 60e3) },
      recording: null,
      location: null,
      batch: { archivedAt: null },
    },
    select: { id: true, scheduledAt: true, batch: { select: { name: true, teacher: { select: { name: true } } } } },
  });
  const rows = [];
  for (const c of late) {
    const claimed = await prisma.classAlertSent.createMany({ data: [{ classId: c.id, kind: 'late', at: c.scheduledAt }], skipDuplicates: true });
    if (claimed.count === 1) rows.push({ id: c.id, batch: c.batch.name, teacher: c.batch.teacher.name, at: c.scheduledAt });
  }
  if (!rows.length) return [];
  const m = lateClasses(rows, `${site()}/admin/calendar`);
  await sendEmails(await admins(), m.subject, m.html);
  return rows.map((r) => `${r.id}:late`);
}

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
  const m = classReportsAdmin(
    rows.reverse().map((r) => ({ batch: r.batch, teacher: r.teacher, at: r.at, summary: r.a.summary, engagement: r.a.engagement, band: band(r.a) })),
    `${site()}/admin/class-reports`,
  );
  await sendEmails(await admins(), m.subject, m.html);
  return rows.map((r) => `${r.classId}:admin-report`);
}
