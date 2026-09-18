import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { wa, waEnabled } from '@/lib/whatsapp/config';
import * as gowa from '@/lib/whatsapp/gowa';
import { notesDueAt, resultDueAt, SLA_HOURS, GAP_HOURS } from '@/lib/whatsapp/schedule';

// Chases teachers on WhatsApp for the two things a class owes afterwards:
// the notes (any resource shared after the class started) and the Sunday
// test result (a teacher message tagged #result). Two reminders each, then
// the class is flagged for the admin and chasing stops.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const HOUR = 3600e3;

export async function GET(request: Request) {
  if (request.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!waEnabled()) return NextResponse.json({ skipped: 'WhatsApp relay is off' });

  const now = Date.now();
  const classes = await prisma.class.findMany({
    where: {
      status: { not: 'CANCELLED' },
      scheduledAt: { lte: new Date(now - SLA_HOURS * HOUR), gte: new Date(now - 21 * 24 * HOUR) },
      needsFollowup: false,
    },
    include: { batch: { include: { teacher: true, resources: { select: { createdAt: true } } } } },
  });

  let sent = 0;
  for (const cls of classes) {
    const notesSent = cls.batch.resources.some((r) => r.createdAt >= cls.scheduledAt);
    const jobs = [
      {
        label: 'Class notes',
        how: 'Please send them here as a PDF.',
        due: notesDueAt(cls.scheduledAt),
        done: notesSent,
        count: cls.notesReminderCount,
        field: 'notesReminderCount' as const,
      },
      {
        label: 'Sunday test result',
        how: 'Please send it here with #result in the message.',
        due: resultDueAt(cls.scheduledAt),
        done: cls.resultSentAt !== null,
        count: cls.resultReminderCount,
        field: 'resultReminderCount' as const,
      },
    ];

    for (const job of jobs) {
      // Reminder 1 at the due time, reminder 2 one gap later, then stop.
      if (job.done || job.count >= 2 || job.due + job.count * GAP_HOURS * HOUR > now) continue;
      try {
        await gowa.sendText(
          wa.teacherDevice,
          cls.batch.teacher.waJid,
          `Reminder ${job.count + 1}/2: ${job.label} for ${cls.batch.name} is overdue. ${job.how}`,
        );
        const second = job.count + 1 >= 2;
        await prisma.class.update({
          where: { id: cls.id },
          data: { [job.field]: job.count + 1, ...(second ? { needsFollowup: true } : {}) },
        });
        sent += 1;
        if (second) {
          await gowa.alertAdmin(
            `${job.label} still missing for ${cls.batch.name} (teacher ${cls.batch.teacher.name}) after 2 reminders.`,
          );
        }
      } catch (err) {
        console.error(`[whatsapp] chase failed for class ${cls.id}:`, err);
      }
    }
  }

  return NextResponse.json({ remindersSent: sent, classesChecked: classes.length });
}
