import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { familyReminder, teacherReminder } from '@/lib/email-templates';
import { batchEmails } from '@/lib/batch-emails';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { CalendarLimitError, CalendarReconnectError, syncCalendar } from '@/lib/google-calendar';

// Room for the Google Calendar sync's batch of API calls (up to 300 a run).
export const maxDuration = 300;

// The WhatsApp relay (almaed repo) calls this every 5 minutes; the GitHub Actions workflow is a
// backup. Tops up weekly classes, then finds classes
// starting in the next 3 hours that haven't been reminded about yet,
// and emails the teacher and students in that batch.
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  // An unset secret must not let "Bearer undefined" through.
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Weekly classes roll forward here too, so they keep coming even if nobody opens the batch.
  const classesAdded = await topUpWeeklyClasses();

  const now = new Date();
  const soon = new Date(now.getTime() + 3 * 60 * 60 * 1000);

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
    const studentNames = cls.batch.students.filter((s) => s.student.isActive).map((s) => s.student.name);
    // The batch's reminder emails (as admin set them, else the accounts' own). sendEmails sends one
    // email per address, from the AlmaEd Gmail when connected, so nobody sees anyone else's.
    const to = batchEmails(cls.batch);
    const t = teacherReminder(cls.batch.teacher.name, studentNames, r);
    await sendEmails(to.teacher.map((email) => ({ email })), t.subject, t.html);
    const f = familyReminder(studentNames, r);
    await sendEmails(to.family.map((email) => ({ email })), f.subject, f.html);

    await prisma.class.update({ where: { id: cls.id }, data: { reminderSentAt: now } });
  }

  // Google Calendar invites follow the classes; a failure there must not undo the reminders above.
  const calendar = await syncCalendar().catch((err) =>
    err instanceof CalendarLimitError ? { paused: err.message } : err instanceof CalendarReconnectError ? { error: 'reconnect needed' } : { error: String(err instanceof Error ? err.message : err) },
  );

  return NextResponse.json({ remindersSent: upcomingClasses.length, classesAdded, calendar });
}
