import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { classCritical, classReportsAdmin, classSummaryFamily, lateClasses, missedReminders, whatsappStuck } from '@/lib/email-templates';
import { missedChannels, WA_KINDS } from '@/lib/class-alerts';
import { batchEmails } from '@/lib/batch-emails';
import { startOfTodayIst } from '@/lib/ist';
import { MEASURES, type Analysis, type Measure } from '@/lib/meet-notes';
import { scheduleRules } from '@/lib/reschedule-rules';
import { OBS_RECORDING } from '@/lib/recording-switch';

const site = () => (process.env.NEXTAUTH_URL || '').replace(/\/$/, '');
const admins = () => prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });

// Class health bands, worst first: Critical (look today), Review (this week), Monitor, Healthy.
export const BANDS = ['Critical', 'Review', 'Monitor', 'Healthy'] as const;
export type Band = (typeof BANDS)[number];
/** The flags that count: all but those admin marked not true. */
export const liveFlags = (a: Pick<Analysis, 'flags' | 'review'>) => (a.flags ?? []).filter((_, i) => !a.review?.notTrue?.includes(i));
/** The class's band from its score and flags; null for reports made before scores. */
export function band(a: Pick<Analysis, 'score' | 'flags' | 'review'>): Band | null {
  if (a.score == null) return null;
  const f = liveFlags(a);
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
  // "Started" means the recording was started: nothing to check with recording off.
  if (!OBS_RECORDING) return [];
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

const WA_STUCK_KEY = 'whatsappStuckAlertAt';

/**
 * WhatsApp that should have gone out and didn't, so the relay (almaed repo, on the Oracle server
 * almaed-relay since 2026-11-24) is likely down: classes with "Send reminders" on that started
 * 5-60 minutes ago with no WhatsApp reminder sent (the relay's class_alerts_sent kind wa-30m,
 * wa-4h/wa-1h/wa-10m before 2026-12-01, or before 2026-11-24 its 30- and 2-minute stamps on Class), and teachers'
 * doubt replies still unsent after 15 minutes. One email to admins, then quiet for 6 hours.
 * ponytail: a class added under 5 minutes before its start is skipped (it never gets a WhatsApp);
 * one moved to start within a minute or two could still raise a false alarm.
 */
export async function alertWhatsAppStuck(now = new Date()) {
  const last = (await prisma.appSetting.findUnique({ where: { key: WA_STUCK_KEY } }))?.value;
  if (last && now.getTime() - Date.parse(last) < 6 * 3600e3) return [];
  const found = await Promise.all([
    prisma.class.findMany({
      where: {
        status: 'SCHEDULED',
        scheduledAt: { gte: new Date(now.getTime() - 60 * 60e3), lte: new Date(now.getTime() - 5 * 60e3) },
        teacherWaRemindedAt: null,
        lastCallWaAt: null,
        alertsSent: { none: { kind: { in: WA_KINDS } } },
        batch: { waReminders: true, archivedAt: null, teacher: { isActive: true } },
      },
      select: { scheduledAt: true, createdAt: true, batch: { select: { name: true, teacher: { select: { name: true } } } } },
    }),
    // The relay's own outbox query (almaed src/outbox.js, PENDING_DOUBTS), counting what it hasn't
    // sent; 'sending:' is a row it claimed and then lost.
    prisma.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS n FROM "DoubtMessage" d
      JOIN "Batch" b ON b.id = d."batchId"
      JOIN "WaConversation" c ON c."teacherId" = b."teacherId" AND c."studentId" = d."studentId"
      WHERE (d."waMessageId" IS NULL OR d."waMessageId" LIKE 'sending:%') AND d."senderId" = b."teacherId"
        AND c."studentGroupJid" IS NOT NULL AND NOT c."removeGroup" AND b."archivedAt" IS NULL
        AND d."createdAt" BETWEEN now() - interval '1 day' AND now() - interval '15 minutes'`,
  ]).catch((err) => {
    // Never let this check stop the alerts that run after it in the same cron.
    console.error('[whatsapp-stuck]', err);
    return null;
  });
  if (!found) return [];
  const [classes, [{ n: unsent }]] = found;
  const missed = classes.filter((c) => c.scheduledAt.getTime() - c.createdAt.getTime() >= 5 * 60e3);
  if (!missed.length && !unsent) return [];
  await prisma.appSetting.upsert({ where: { key: WA_STUCK_KEY }, create: { key: WA_STUCK_KEY, value: now.toISOString() }, update: { value: now.toISOString() } });
  const m = whatsappStuck(missed.map((c) => ({ batch: c.batch.name, teacher: c.batch.teacher.name, at: c.scheduledAt })), unsent);
  await sendEmails(await admins(), m.subject, m.html);
  return ['whatsapp-stuck'];
}

/**
 * The safety net for the one class reminder: classes that started 1-48 hours ago (not cancelled,
 * batch not removed, "Send reminders" on) with no reminder email or no WhatsApp. Email has
 * no other watch (alertWhatsAppStuck covers WhatsApp), and the email retry gives up at the start.
 * Looking back 2 days also catches a class cancelled at the time and put back later. Each class is
 * reported once (class_alerts_sent kind "missed"), given back if the email to admins fails.
 */
export async function alertMissedReminders(now = new Date()) {
  const classes = await prisma.class
    .findMany({
      where: {
        status: { in: ['SCHEDULED', 'COMPLETED'] },
        scheduledAt: { gte: new Date(now.getTime() - 48 * 3600e3), lte: new Date(now.getTime() - 3600e3) },
        batch: { archivedAt: null, waReminders: true },
        alertsSent: { none: { kind: 'missed' } },
      },
      select: {
        id: true,
        scheduledAt: true,
        createdAt: true,
        alertsSent: { select: { kind: true, at: true } },
        batch: { select: { name: true, teacher: { select: { name: true, isActive: true } } } },
      },
    })
    .catch((err) => {
      console.error('[missed-reminders]', err); // never stop the alerts after it in the same cron
      return [];
    });
  const found = [];
  for (const c of classes) {
    const missed = missedChannels({ ...c, whatsapp: c.batch.teacher.isActive, sent: c.alertsSent });
    if (!missed.length) continue;
    const { count } = await prisma.classAlertSent.createMany({ data: [{ classId: c.id, kind: 'missed', at: c.scheduledAt }], skipDuplicates: true });
    if (count === 1) found.push({ id: c.id, at: c.scheduledAt, batch: c.batch.name, teacher: c.batch.teacher.name, missed });
  }
  if (!found.length) return [];
  const to = await admins();
  const m = missedReminders(found, `${site()}/admin/calendar`);
  const failed = await sendEmails(to, m.subject, m.html);
  if (failed.length && failed.length === new Set(to.flatMap((a) => [a.email, ...a.altEmails])).size) {
    await prisma.classAlertSent.deleteMany({ where: { kind: 'missed', classId: { in: found.map((c) => c.id) } } });
    return [];
  }
  return found.map((c) => `${c.id}:missed`);
}

/** Analysed classes (Meet notes) with their batch and teacher, newest first. */
// workspace: one admin dashboard's classes only (lib/workspace.ts); the cron's email has all.
export async function classReports(where: { from: Date; to?: Date; workspace?: string }) {
  const classes = await prisma.class.findMany({
    where: { scheduledAt: { gte: where.from, ...(where.to && { lt: where.to }) }, ...(where.workspace && { batch: { workspace: where.workspace } }) },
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
      return { classId: c.id, at: c.scheduledAt, batch: c.batch.name, teacherId: t.teacherId, teacher: teachers.get(t.teacherId) ?? 'Teacher', a: t.analysis as unknown as Analysis };
    });
}

export const ON_TIME_MINUTES = 2; // joining the Meet up to 2 minutes after the start counts as on time
/** Minutes after the class's start the teacher joined the Meet (negative: early); null if not known. */
export const lateMinutes = (a: Pick<Analysis, 'joinedAt'>, at: Date) => (a.joinedAt ? Math.round((Date.parse(a.joinedAt) - at.getTime()) / 60000) : null);

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
/**
 * Like Wise's tutor reports, from class reports: per teacher, average health, this week (last 7 days)
 * against the 7 before (a trend only when it moved 5 or more), bands, % of classes joined on time,
 * strongest and weakest measure, and the most common flag. Worst average first.
 */
export function teacherScorecards(reports: { teacherId: string; teacher: string; at: Date; a: Analysis }[], now = new Date()) {
  const byTeacher = new Map<string, typeof reports>();
  for (const r of reports) byTeacher.set(r.teacherId, [...(byTeacher.get(r.teacherId) ?? []), r]);
  return [...byTeacher.values()]
    .map((rs) => {
      const scored = rs.filter((r) => r.a.score != null);
      const ago = (r: { at: Date }) => (now.getTime() - r.at.getTime()) / 864e5;
      const thisWeek = mean(scored.filter((r) => ago(r) < 7).map((r) => r.a.score!));
      const lastWeek = mean(scored.filter((r) => ago(r) >= 7 && ago(r) < 14).map((r) => r.a.score!));
      const moved = thisWeek != null && lastWeek != null ? thisWeek - lastWeek : 0;
      const late = rs.map((r) => lateMinutes(r.a, r.at)).filter((m): m is number => m != null);
      const measured = rs.filter((r) => r.a.measures);
      const byMeasure = measured.length
        ? (Object.keys(MEASURES) as Measure[]).map((m) => ({ m, avg: mean(measured.map((r) => r.a.measures![m]))! })).sort((x, y) => y.avg - x.avg)
        : [];
      const flagCount = new Map<string, number>();
      for (const r of rs) for (const f of liveFlags(r.a)) flagCount.set(f.what.toLowerCase(), (flagCount.get(f.what.toLowerCase()) ?? 0) + 1);
      const topFlag = [...flagCount].sort((x, y) => y[1] - x[1])[0];
      const avg = mean(scored.map((r) => r.a.score!));
      return {
        teacherId: rs[0].teacherId,
        teacher: rs[0].teacher,
        classes: rs.length,
        avg: avg == null ? null : Math.round(avg),
        thisWeek: thisWeek == null ? null : Math.round(thisWeek),
        lastWeek: lastWeek == null ? null : Math.round(lastWeek),
        trend: moved >= 5 ? ('Improving' as const) : moved <= -5 ? ('Slipping' as const) : null,
        bands: Object.fromEntries(BANDS.map((b) => [b, rs.filter((r) => band(r.a) === b).length])) as Record<Band, number>,
        onTime: late.length ? Math.round((100 * late.filter((m) => m <= ON_TIME_MINUTES).length) / late.length) : null,
        strongest: byMeasure.length ? byMeasure[0].m : null,
        weakest: byMeasure.length ? byMeasure[byMeasure.length - 1].m : null,
        topFlag: topFlag ? { what: topFlag[0], times: topFlag[1] } : null,
      };
    })
    .sort((x, y) => (x.avg ?? 101) - (y.avg ?? 101));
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
