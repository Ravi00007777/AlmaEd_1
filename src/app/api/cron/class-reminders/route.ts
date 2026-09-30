import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getResend, EMAIL_FROM } from '@/lib/resend';
import { topUpWeeklyClasses } from '@/lib/weekly-classes';
import { syncCalendar } from '@/lib/google-calendar';

// Room for the Google Calendar sync's batch of API calls.
export const maxDuration = 60;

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

  const resend = getResend();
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
    const recipients = [cls.batch.teacher, ...cls.batch.students.map((s) => s.student)];
    const when = cls.scheduledAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    // Extra notification emails (User.altEmails) get the reminder too.
    const addresses = [...new Set(recipients.flatMap((r) => [r.email, ...r.altEmails]))];

    await Promise.all(
      addresses.map((to) =>
        resend.emails.send({
          from: EMAIL_FROM,
          to,
          subject: `Class at ${when} IST: ${cls.batch.name}`,
          html: `<p>Your class "${cls.batch.name}" starts at ${when} IST.</p>${cls.topic ? `<p>Topic: ${cls.topic}</p>` : ''}<p><a href="${cls.meetLink ?? cls.batch.meetLink}">Join on Google Meet</a></p>`,
        })
      )
    );

    await prisma.class.update({ where: { id: cls.id }, data: { reminderSentAt: now } });
  }

  // Google Calendar invites follow the classes; a failure there must not undo the reminders above.
  const calendar = await syncCalendar().catch((err) => ({ error: String(err instanceof Error ? err.message : err) }));

  return NextResponse.json({ remindersSent: upcomingClasses.length, classesAdded, calendar });
}
