import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { batchEmails, ownEmails, substituteOf } from '@/lib/batch-emails';
import { classInvite } from '@/lib/ics';
import { classInviteEmail, type InviteKind } from '@/lib/email-templates';
import { connectedEmail } from '@/lib/google-calendar';
import { CLASS_MINUTES } from '@/lib/class-status';
import { quietCancel } from '@/lib/class-alerts';
import { PLATFORMS, platformOf } from '@/lib/platform';

// What a one-off change to a class sends, like Google Calendar: a calendar invite to the batch's
// teacher and family addresses (the ones its reminders go to) and a substitute taking it, one email each. A new or moved class
// goes into (or moves in) their calendar; a cancelled one comes off it. Regular weekly classes
// don't send one each: the weekly top-up would flood inboxes and Gmail's daily limit.

/**
 * Sends class `classId`'s invite: new, moved (from `was`) or cancelled. Never throws.
 * only: just these addresses (a substitute put on or taken off the class).
 */
export async function sendClassInvite(classId: string, kind: InviteKind, was?: Date, only?: string[]) {
  try {
    const c = await prisma.class.findUnique({
      where: { id: classId },
      select: {
        id: true,
        scheduledAt: true,
        topic: true,
        meetLink: true,
        location: { select: { address: true } },
        takenBy: { select: { id: true, email: true, altEmails: true, isActive: true } },
        batch: {
          select: {
            name: true,
            meetLink: true,
            teacherEmails: true,
            familyEmails: true,
            teacherId: true,
            teacher: { select: { email: true, altEmails: true, isActive: true } },
            students: { select: { student: { select: { email: true, altEmails: true, isActive: true } } } },
          },
        },
      },
    });
    if (!c) return;
    // A whole class cancelled early: nothing (a substitute taken off, `only`, is still told).
    if (kind === 'cancelled' && !only && quietCancel(c.scheduledAt)) return;
    const link = c.meetLink ?? c.batch.meetLink;
    const place = c.location?.address ?? null;
    const isTest = c.topic?.startsWith('Test:') ?? false;
    const topic = c.topic?.replace(/^Test:\s*/, '') || null;
    const to = batchEmails(c.batch);
    const sub = substituteOf(c);
    // The invite comes from the AlmaEd Gmail; without one, from the address on every email.
    const gmail = await connectedEmail();
    const organizer = gmail?.includes('@') ? gmail : 'almaed021@gmail.com';
    const method = kind === 'cancelled' ? 'CANCEL' : 'REQUEST';
    const m = classInviteEmail(kind, { batch: c.batch.name, at: c.scheduledAt, topic: c.topic, link, place, was });
    const emails = only ?? [...new Set([...to.teacher, ...(sub ? ownEmails(sub) : []), ...to.family])];
    await sendEmails(emails.map((email) => ({ email })), m.subject, m.html, {
      method,
      ics: (email) =>
        classInvite({
          id: c.id,
          method,
          start: c.scheduledAt,
          minutes: CLASS_MINUTES,
          summary: `AlmaED ${isTest ? 'Test' : 'Class'} · ${c.batch.name}${topic ? `: ${topic}` : ''}`,
          description: `${topic ? `Topic: ${topic}\n` : ''}${place ? `In person at ${place}` : `Join on ${PLATFORMS[platformOf({ meetLink: link })].name}: ${link}`}\n\nTeam AlmaED`,
          location: place ?? link,
          url: place ? undefined : link,
          organizer,
          attendee: email,
        }),
    });
  } catch (err) {
    console.error(`[class-invite] ${kind} ${classId}:`, err);
  }
}
