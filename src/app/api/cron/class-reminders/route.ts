import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { demoReminder, studentReminder, teacherReminder } from '@/lib/email-templates';
import { DEMO_INCLUDE, demoPeople } from '@/lib/demo';
import { batchEmails } from '@/lib/batch-emails';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { CalendarLimitError, CalendarReconnectError, syncCalendar } from '@/lib/google-calendar';

// Room for the Google Calendar sync's batch of API calls (up to 300 a run).
export const maxDuration = 300;

// How long before a class its reminder goes out. Late enough that admin can still move or
// cancel a class, or add an emergency one, before anyone is told.
const REMIND_BEFORE_MS = 30 * 60 * 1000;

// The WhatsApp relay (CRM_GoWa repo) calls this every 5 minutes; the GitHub Actions workflow is a
// backup. Tops up weekly classes, then finds classes starting in the next 30 minutes that
// haven't been reminded about yet, and emails the teacher and each student.
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  // An unset secret must not let "Bearer undefined" through.
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Weekly classes roll forward here too, so they keep coming even if nobody opens the batch.
  const classesAdded = await topUpWeeklyClasses();

  const now = new Date();
  const soon = new Date(now.getTime() + REMIND_BEFORE_MS);

  const upcomingClasses = await prisma.class.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gte: now, lte: soon },
      reminderSentAt: null,
      batch: { archivedAt: null },
    },
    include: {
      batch: {
        include: { teacher: true, students: { include: { student: true } } },
      },
    },
  });

  for (const cls of upcomingClasses) {
    const r = { at: cls.scheduledAt, topic: cls.topic, link: cls.meetLink ?? cls.batch.meetLink };
    const students = cls.batch.students.map((s) => s.student).filter((s) => s.isActive);
    const studentNames = students.map((s) => s.name);
    // The batch's reminder emails (as admin set them, else the accounts' own). sendEmails sends one
    // email per address, from the AlmaEd Gmail when connected, so nobody sees anyone else's.
    const to = batchEmails(cls.batch);
    const t = teacherReminder(cls.batch.teacher.name, studentNames, r, now);
    await sendEmails(to.teacher.map((email) => ({ email })), t.subject, t.html);
    if (cls.batch.familyEmails.length) {
      // Admin typed the family addresses for the whole batch, so they can't be told apart: one email greeting every student.
      const f = studentReminder(studentNames, r, now);
      await sendEmails(to.family.map((email) => ({ email })), f.subject, f.html);
    } else {
      // Each student (and the extra addresses on their account, e.g. a parent's) is greeted by name.
      for (const student of students) {
        const f = studentReminder([student.name], r, now);
        await sendEmails([{ email: student.email, altEmails: student.altEmails }], f.subject, f.html);
      }
    }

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

  return NextResponse.json({ remindersSent: upcomingClasses.length, demoRemindersSent: demos.length, classesAdded, calendar });
}
