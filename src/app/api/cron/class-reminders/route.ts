import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { demoReminder, istTime } from '@/lib/email-templates';
import { DEMO_INCLUDE, demoPeople } from '@/lib/demo';
import { sendPush } from '@/lib/push';
import { substituteOf } from '@/lib/batch-emails';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { CalendarLimitError, CalendarReconnectError, syncCalendar } from '@/lib/google-calendar';
import { pullAllAdmins } from '@/lib/google-pull';
import { OBS_RECORDING } from '@/lib/recording-switch';

// Room for the Google Calendar sync's batch of API calls (up to 300 a run).
export const maxDuration = 300;

// The push to phones goes 30 minutes before. The class reminder email also goes 30 minutes before,
// but from the class-alerts cron (src/lib/class-alerts.ts); this route's own 30-minute and 2-minute
// emails were stopped on 2026-11-24 (templates kept in email-templates.ts).
const REMIND_BEFORE_MS = 30 * 60 * 1000;

const CLASS_INCLUDE = { takenBy: true, batch: { include: { teacher: true, students: { include: { student: true } } } } } as const;

// Supabase pg_cron (almaed-class-reminders) and the WhatsApp relay call this every 5 minutes; the
// GitHub Actions workflow is a backup. Pushes each class to phones about 30 minutes before, tops up
// weekly classes, sends demo reminders and syncs Google Calendar.
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  // An unset secret must not let "Bearer undefined" through.
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  // ?only=last-call: the 2-minute email is gone, but Supabase's almaed-last-call job and the relay
  // still ask every minute; answer at once.
  if (new URL(request.url).searchParams.get('only') === 'last-call') return NextResponse.json({ lastCallsSent: 0 });

  // Weekly classes roll forward here too, so they keep coming even if nobody opens the batch.
  const classesAdded = await topUpWeeklyClasses();

  const soon = new Date(now.getTime() + REMIND_BEFORE_MS);

  const upcomingClasses = await prisma.class.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gt: now, lte: soon },
      reminderSentAt: null,
      // The batch's Stop reminders stops the push too.
      batch: { archivedAt: null, waReminders: true },
    },
    include: CLASS_INCLUDE,
  });

  for (const cls of upcomingClasses) {
    const link = cls.meetLink ?? cls.batch.meetLink;
    const students = cls.batch.students.map((s) => s.student).filter((s) => s.isActive);
    // A substitute taking it gets the teacher's push too.
    const sub = substituteOf(cls);
    // A push on the devices they turned notifications on in (lib/push.ts): teachers start from
    // their Classes page (so OBS records it), students join the Meet.
    const at = `${istTime(cls.scheduledAt)} IST`;
    await sendPush([cls.batch.teacherId, ...(sub ? [sub.id] : [])], OBS_RECORDING ? { title: `Class at ${at}`, body: `${cls.batch.name}: start it from your Classes page`, url: '/teacher/classes' } : { title: `Class at ${at}`, body: `${cls.batch.name}: tap to join`, url: link });
    await sendPush(students.map((s) => s.id), { title: `Class at ${at}`, body: `${cls.batch.name}: tap to join`, url: link });

    await prisma.class.update({ where: { id: cls.id }, data: { reminderSentAt: now } });
  }

  // Demo classes (admin → Demo classes): the same 30-minute email reminder, to teacher and student.
  // The relay sends the WhatsApp one.
  // A problem here (e.g. the demo tables not created yet) must not stop the class reminders above
  // or the calendar sync below.
  const demos = await prisma.demoClass
    .findMany({ where: { status: 'SCHEDULED', scheduledAt: { gte: now, lte: soon }, reminderSentAt: null }, include: DEMO_INCLUDE })
    .catch((err) => {
      console.error('[reminders] demo classes skipped:', err instanceof Error ? err.message : err);
      return [];
    });
  for (const d of demos) {
    // Claimed first, so two overlapping runs can't both send it.
    const { count } = await prisma.demoClass.updateMany({ where: { id: d.id, reminderSentAt: null }, data: { reminderSentAt: now } });
    if (count !== 1) continue;
    const p = demoPeople(d);
    const info = { at: d.scheduledAt, topic: d.topic, link: d.meetLink };
    const s = demoReminder('student', p.student.name, p.teacher.name, info, now);
    const t = demoReminder('teacher', p.teacher.name, p.student.name, info, now);
    await sendEmails(p.student.emails.map((email) => ({ email })), s.subject, s.html);
    await sendEmails(p.teacher.emails.map((email) => ({ email })), t.subject, t.html);
  }

  // Google Calendar invites follow the classes; a failure there must not undo the reminders above.
  const calendar = await syncCalendar().catch((err) =>
    err instanceof CalendarLimitError ? { paused: err.message } : err instanceof CalendarReconnectError ? { error: 'reconnect needed' } : { error: String(err instanceof Error ? err.message : err) },
  );

  // And the other way: classes admins moved or deleted in their own Google Calendar.
  const fromGoogle = await pullAllAdmins(new URL(request.url).origin).catch((err) => String(err instanceof Error ? err.message : err));

  return NextResponse.json({ pushesSent: upcomingClasses.length, demoRemindersSent: demos.length, classesAdded, calendar, fromGoogle });
}
