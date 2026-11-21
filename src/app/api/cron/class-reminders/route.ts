import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { demoReminder, istTime, startingReminder, studentReminder, teacherReminder } from '@/lib/email-templates';
import { DEMO_INCLUDE, demoPeople } from '@/lib/demo';
import { sendPush } from '@/lib/push';
import { sharedZone, timeZonesOf } from '@/lib/time-zone';
import { batchEmails, substituteOf } from '@/lib/batch-emails';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { CalendarLimitError, CalendarReconnectError, syncCalendar } from '@/lib/google-calendar';
import { pullAllAdmins } from '@/lib/google-pull';

// Room for the Google Calendar sync's batch of API calls (up to 300 a run).
export const maxDuration = 300;

// How long before a class its reminder goes out. Late enough that admin can still move or
// cancel a class, or add an emergency one, before anyone is told.
const REMIND_BEFORE_MS = 30 * 60 * 1000;
// The last call ("starts in 2 minutes, join now"); a class this close gets only that one, not both.
const LAST_CALL_MS = 2 * 60 * 1000;
const LAST_CALL_ONLY_INSIDE_MS = 3 * 60 * 1000;

const CLASS_INCLUDE = { takenBy: true, batch: { include: { teacher: true, students: { include: { student: true } } } } } as const;

/** Emails each class starting in the next 2 minutes its last call, once (claimed first, so two runs can't both send). */
async function lastCalls(now: Date) {
  const due = await prisma.class.findMany({
    where: { status: 'SCHEDULED', scheduledAt: { gt: now, lte: new Date(now.getTime() + LAST_CALL_MS) }, lastCallSentAt: null, batch: { archivedAt: null } },
    include: CLASS_INCLUDE,
  });
  let sent = 0;
  for (const cls of due) {
    const { count } = await prisma.class.updateMany({ where: { id: cls.id, lastCallSentAt: null }, data: { lastCallSentAt: now } });
    if (count !== 1) continue;
    const r = { at: cls.scheduledAt, topic: cls.topic, link: cls.meetLink ?? cls.batch.meetLink };
    const students = cls.batch.students.map((s) => s.student).filter((s) => s.isActive);
    const names = students.map((s) => s.name);
    const to = batchEmails(cls.batch);
    const zones = await timeZonesOf(students.map((s) => s.id));
    const t = startingReminder(names, r, cls.batch.teacher.name);
    await sendEmails(to.teacher.map((email) => ({ email })), t.subject, t.html);
    const sub = substituteOf(cls);
    if (sub) {
      const s = startingReminder(names, r, sub.name);
      await sendEmails([sub], s.subject, s.html);
    }
    if (cls.batch.familyEmails.length) {
      const f = startingReminder(names, { ...r, tz: sharedZone(zones, students.map((s) => s.id)) });
      await sendEmails(to.family.map((email) => ({ email })), f.subject, f.html);
    } else {
      for (const student of students) {
        const f = startingReminder([student.name], { ...r, tz: zones.get(student.id) });
        await sendEmails([{ email: student.email, altEmails: student.altEmails }], f.subject, f.html);
      }
    }
    sent++;
  }
  return sent;
}

// The WhatsApp relay (CRM_GoWa repo) calls this every 5 minutes, and with ?only=last-call every
// minute; the GitHub Actions workflow is a backup. Emails the teacher and each student twice per
// class: about 30 minutes before, and a last call 2 minutes before. Also tops up weekly classes.
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  // An unset secret must not let "Bearer undefined" through.
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const now = new Date();
  // ?only=last-call: just the 2-minute reminders (the relay asks every minute, so they go out on time).
  const lastCallsSent = await lastCalls(now);
  if (new URL(request.url).searchParams.get('only') === 'last-call') return NextResponse.json({ lastCallsSent });

  // Weekly classes roll forward here too, so they keep coming even if nobody opens the batch.
  const classesAdded = await topUpWeeklyClasses();

  const soon = new Date(now.getTime() + REMIND_BEFORE_MS);

  const upcomingClasses = await prisma.class.findMany({
    where: {
      status: 'SCHEDULED',
      // Closer than 3 minutes, the last call above covers it.
      scheduledAt: { gt: new Date(now.getTime() + LAST_CALL_ONLY_INSIDE_MS), lte: soon },
      reminderSentAt: null,
      batch: { archivedAt: null },
    },
    include: CLASS_INCLUDE,
  });

  for (const cls of upcomingClasses) {
    const r = { at: cls.scheduledAt, topic: cls.topic, link: cls.meetLink ?? cls.batch.meetLink };
    const students = cls.batch.students.map((s) => s.student).filter((s) => s.isActive);
    const studentNames = students.map((s) => s.name);
    // The batch's reminder emails (as admin set them, else the accounts' own). sendEmails sends one
    // email per address, from the AlmaEd Gmail when connected, so nobody sees anyone else's.
    const to = batchEmails(cls.batch);
    const zones = await timeZonesOf(students.map((s) => s.id));
    const t = teacherReminder(cls.batch.teacher.name, studentNames, r, now);
    await sendEmails(to.teacher.map((email) => ({ email })), t.subject, t.html);
    // A substitute taking it gets the teacher's reminder too, by their own name.
    const sub = substituteOf(cls);
    if (sub) {
      const s = teacherReminder(sub.name, studentNames, r, now);
      await sendEmails([sub], s.subject, s.html);
    }
    if (cls.batch.familyEmails.length) {
      // Admin typed the family addresses for the whole batch, so they can't be told apart: one email greeting every student.
      const f = studentReminder(studentNames, { ...r, tz: sharedZone(zones, students.map((s) => s.id)) }, now);
      await sendEmails(to.family.map((email) => ({ email })), f.subject, f.html);
    } else {
      // Each student (and the extra addresses on their account, e.g. a parent's) is greeted by name.
      for (const student of students) {
        const f = studentReminder([student.name], { ...r, tz: zones.get(student.id) }, now);
        await sendEmails([{ email: student.email, altEmails: student.altEmails }], f.subject, f.html);
      }
    }

    // And a push on the devices they turned notifications on in (lib/push.ts): teachers start from
    // their Classes page (so OBS records it), students join the Meet.
    const at = `${istTime(cls.scheduledAt)} IST`;
    await sendPush([cls.batch.teacherId, ...(sub ? [sub.id] : [])], { title: `Class at ${at}`, body: `${cls.batch.name}: start it from your Classes page`, url: '/teacher/classes' });
    await sendPush(students.map((s) => s.id), { title: `Class at ${at}`, body: `${cls.batch.name}: tap to join`, url: r.link });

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

  return NextResponse.json({ remindersSent: upcomingClasses.length, lastCallsSent, demoRemindersSent: demos.length, classesAdded, calendar, fromGoogle });
}
