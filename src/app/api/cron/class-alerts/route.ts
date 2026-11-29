import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { sharedZone, timeZonesOf } from '@/lib/time-zone';
import { batchEmails, ownEmails, substituteOf } from '@/lib/batch-emails';
import { classAlert, lowCredits, lowCreditsFamily, paymentRequest } from '@/lib/email-templates';
import { feeReminderDue, MAX_REMINDERS } from '@/lib/fee-reminders';
import { formatRupees, getUpiId } from '@/lib/upi';
import { creditBalances, creditRules, LOW_CREDITS } from '@/lib/credits';
import { alertDue } from '@/lib/class-alerts';
import { sendWeeklyDigests } from '@/lib/weekly-digest';
import { makeRevisionCards } from '@/lib/revision-cards';
import { makeReportDrafts } from '@/lib/report-drafts';
import { nudgeMissingNotes } from '@/lib/notes-nudge';
import { analyseTranscripts } from '@/lib/meet-notes';
import { alertLateClasses, alertWhatsAppStuck, emailAdminClassReports } from '@/lib/class-reports';
import { emailTeacherMonthly } from '@/lib/teacher-monthly';
import { formatIstDay } from '@/lib/ist';
import { cronAuthorized } from '@/lib/recording-status';

// The class reminder emails, 4 hours, 1 hour and 10 minutes before each class. Call it every 5
// minutes (Supabase pg_cron job almaed-class-alerts) with the CRON_SECRET bearer, like
// /api/cron/class-reminders. Email only: the WhatsApp relay sends its own reminders; this only
// tells admins when they stop going out (alertWhatsAppStuck).
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const now = new Date();
  const classes = await prisma.class.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { gt: now, lte: new Date(now.getTime() + 24 * 3600e3) }, batch: { archivedAt: null } },
    include: { location: true, takenBy: true, batch: { include: { teacher: true, students: { include: { student: true } } } } },
  });

  // People who turned these extra reminders off on their profile. ponytail: matched by address, so
  // emails admin typed on a batch page for someone else still get them.
  const optedOut = new Set(
    (await prisma.emailOptout.findMany({ select: { user: { select: { email: true, altEmails: true } } } })).flatMap((o) => [o.user.email, ...o.user.altEmails].map((e) => e.toLowerCase())),
  );
  const keep = (list: string[]) => list.filter((e) => !optedOut.has(e.toLowerCase()));
  // Admin's cancellation policy (Admin → Agreement), at the foot of the family's reminders.
  const policy = (await prisma.appSetting.findUnique({ where: { key: 'email.cancellationPolicy' } }))?.value ?? null;
  const sent: string[] = [];
  for (const cls of classes) {
    const due = alertDue((cls.scheduledAt.getTime() - now.getTime()) / 60e3);
    if (!due) continue;
    // Claimed first, so two runs can't both send it.
    const claimed = await prisma.classAlertSent.createMany({ data: [{ classId: cls.id, kind: due.kind, at: cls.scheduledAt }], skipDuplicates: true });
    if (claimed.count !== 1) continue;

    const r = { at: cls.scheduledAt, topic: cls.topic, link: cls.meetLink ?? cls.batch.meetLink, place: cls.location?.address };
    const active = cls.batch.students.map((s) => s.student).filter((s) => s.isActive);
    const names = active.map((s) => s.name);
    const to = batchEmails(cls.batch);
    const t = classAlert(due.label, names, r, cls.batch.teacher.name);
    // The family's email also gives the time where they live, when every student shares one zone.
    const f = classAlert(due.label, names, { ...r, tz: sharedZone(await timeZonesOf(active.map((s) => s.id)), active.map((s) => s.id)) }, undefined, policy);
    await sendEmails(keep(to.teacher).map((email) => ({ email })), t.subject, t.html);
    await sendEmails(keep(to.family).map((email) => ({ email })), f.subject, f.html);
    const sub = substituteOf(cls);
    if (sub) {
      const s = classAlert(due.label, names, r, sub.name);
      await sendEmails(keep(ownEmails(sub)).map((email) => ({ email })), s.subject, s.html);
    }
    sent.push(`${cls.id}:${due.kind}`);
  }

  // Admin hears once per pack when a student's prepaid classes are nearly used up.
  const low = [...(await creditBalances())].filter(([, b]) => b.left <= LOW_CREDITS && !b.latest.lowAlertedAt);
  if (low.length) {
    const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });
    const people = new Map((await prisma.user.findMany({ where: { id: { in: low.map(([id]) => id) }, isActive: true }, select: { id: true, name: true, email: true, altEmails: true } })).map((u) => [u.id, u]));
    const { familyAlert } = await creditRules();
    for (const [id, b] of low) {
      const claimed = await prisma.creditPack.updateMany({ where: { id: b.latest.id, lowAlertedAt: null }, data: { lowAlertedAt: now } });
      const student = people.get(id);
      if (claimed.count !== 1 || !student) continue;
      const m = lowCredits(student.name, Math.max(b.left, 0), `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/admin/credits`);
      await sendEmails(admins, m.subject, m.html);
      // The family's renewal reminder, when admin turned that rule on.
      if (familyAlert) {
        const f = lowCreditsFamily(student.name, Math.max(b.left, 0), `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/student/payments`);
        await sendEmails([student], f.subject, f.html);
      }
      sent.push(`${id}:credits`);
    }
  }

  // Unpaid fee requests the parent hasn't marked paid: a reminder every few days, a few at most.
  const unpaid = await prisma.payment.findMany({
    where: { status: 'PENDING', parentPaidAt: null },
    include: { reminders: { select: { sentAt: true } }, dueDate: true, student: { select: { name: true, email: true, altEmails: true, isActive: true } } },
  });
  const due = unpaid.filter((p) => p.student.isActive && feeReminderDue(p.createdAt, p.reminders.map((r) => r.sentAt), now, p.dueDate?.dueAt));
  if (due.length) {
    const upiId = await getUpiId();
    const feesUrl = `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/student/payments`;
    for (const p of due) {
      // Claimed first: a reminder row only if the count is still below the cap (two runs can't both send).
      const n = await prisma.paymentReminder.count({ where: { paymentId: p.id } });
      if (n !== p.reminders.length || n >= MAX_REMINDERS) continue;
      await prisma.paymentReminder.create({ data: { paymentId: p.id } });
      const m = paymentRequest(p.student.name, formatRupees(Number(p.amount)), p.note, upiId, feesUrl, null, p.dueDate && formatIstDay(p.dueDate.dueAt));
      await sendEmails([p.student], `Reminder: ${m.subject}`, m.html);
      sent.push(`${p.id}:fee`);
    }
  }
  // Admins hear when an online class is 5+ minutes past its time and nobody started it.
  sent.push(...(await alertLateClasses(now)));
  // Admins hear when WhatsApp reminders or doubt replies didn't go out (the relay is down).
  sent.push(...(await alertWhatsAppStuck(now)));
  // Sunday evening: each family's weekly email, a batch of students per run.
  sent.push(...(await sendWeeklyDigests(now)));
  // Mornings: teachers hear about yesterday's classes still missing class notes.
  sent.push(...(await nudgeMissingNotes(now)));
  // AI revision cards from teachers' new class notes, a few per run.
  sent.push(...(await makeRevisionCards()));
  // AI analysis of classes the Meet notes extension recorded, one per run.
  sent.push(...(await analyseTranscripts(now)));
  // Mornings: admins get yesterday's class reports in one email.
  sent.push(...(await emailAdminClassReports(now)));
  // First week of the month: each teacher's month by email, a few per run.
  sent.push(...(await emailTeacherMonthly(now)));
  // First week of the month: AI drafts of last month's progress reports, a few per run.
  sent.push(...(await makeReportDrafts(now)));
  return NextResponse.json({ sent });
}
