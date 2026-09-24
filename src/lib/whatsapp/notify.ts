import { prisma } from '@/lib/prisma';
import { wa, waEnabled } from './config';
import * as gowa from './gowa';
import { normalizeTag } from './routing';

// Outbound WhatsApp from the dashboard side: mirroring a doubt message typed
// on the site, resource/class notifications, and keeping tags/JIDs filled in.
// Every function here is best-effort — WhatsApp being down or off must never
// break the Server Action that called it, exactly like `src/lib/notify.ts`
// does for email.

async function quietly<T>(what: string, fn: () => Promise<T>): Promise<T | null> {
  if (!waEnabled()) return null;
  try {
    return await fn();
  } catch (err) {
    console.error(`[whatsapp] ${what} failed:`, err);
    return null;
  }
}

/** Sends a doubt message typed on the dashboard on to the other side's WhatsApp. */
export async function mirrorDoubtMessage(messageId: string): Promise<void> {
  await quietly('doubt mirror', async () => {
    const msg = await prisma.doubtMessage.findUnique({
      where: { id: messageId },
      include: {
        sender: true,
        student: true,
        batch: { include: { teacher: true, students: { where: {}, select: { studentId: true, tag: true } } } },
      },
    });
    if (!msg || msg.waInId) return; // came from WhatsApp already: don't echo it back
    const fromTeacher = msg.senderId === msg.batch.teacherId;
    const tag = msg.batch.students.find((s) => s.studentId === msg.studentId)?.tag ?? '';
    const to = fromTeacher ? msg.student.waJid : msg.batch.teacher.waJid;
    const device = fromTeacher ? wa.studentDevice : wa.teacherDevice;
    const label = fromTeacher
      ? `Teacher ${msg.batch.teacher.name} (for ${msg.student.name})`
      : `Student ${msg.student.name}${tag ? ` (#${tag})` : ''}`;
    const body = msg.body ?? (msg.imageUrl ? '[image sent on the dashboard]' : '');
    const sent = await gowa.sendText(device, to, `${label}:\n${body}`);
    if (sent?.message_id) {
      await prisma.doubtMessage.update({ where: { id: msg.id }, data: { waOutId: sent.message_id } });
    }
  });
}

/**
 * Sends one WhatsApp notice to every parent in a batch (worded per child,
 * since a parent may have several) and, when `teacherText` is given, to the
 * teacher. Best-effort like everything here.
 */
export async function notifyBatch(
  batchId: string,
  what: string,
  parentText: (studentName: string, batchName: string) => string,
  teacherText?: (batchName: string) => string,
): Promise<void> {
  await quietly(what, async () => {
    const batch = await prisma.batch.findUnique({
      where: { id: batchId },
      include: { teacher: true, students: { include: { student: true } } },
    });
    if (!batch) return;
    if (teacherText) await gowa.sendText(wa.teacherDevice, batch.teacher.waJid, teacherText(batch.name));
    for (const member of batch.students) {
      await gowa.sendText(wa.studentDevice, member.student.waJid, parentText(member.student.name, batch.name));
    }
  });
}

/** Tells a batch's parents on WhatsApp that a teacher shared a new file. */
export async function notifyResource(batchId: string, title: string, type: string, dueAt: Date | null): Promise<void> {
  const due = dueAt ? `\nDue: ${dueAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}` : '';
  await notifyBatch(
    batchId,
    'resource notice',
    (student, batch) =>
      `New ${type.toLowerCase()} for ${student} in ${batch}:\n${title}${due}\nOpen it on the AlmaEd dashboard.`,
  );
}

/** Keeps User.waJid in step with a phone number the admin typed. */
export async function syncWaJid(userId: string, phone: string | null | undefined): Promise<void> {
  const { toJid } = await import('./redact');
  await prisma.user.update({ where: { id: userId }, data: { waJid: toJid(phone, wa.countryCode) } });
}

/** Gives a new batch membership a tag, keeping it unique for teacher and parent. */
export async function assignTag(batchStudentId: string): Promise<void> {
  const member = await prisma.batchStudent.findUnique({
    where: { id: batchStudentId },
    include: { student: true, batch: true },
  });
  if (!member || member.tag) return;
  const base = normalizeTag('', member.student.name) ?? 'student';

  // Tags a teacher or the student's parent already uses; either clashing would
  // make "#diya" ambiguous for someone.
  const taken = await prisma.batchStudent.findMany({
    where: {
      OR: [
        { batch: { teacherId: member.batch.teacherId } },
        { student: { waJid: member.student.waJid ?? '__none__' } },
      ],
      NOT: { id: member.id },
    },
    select: { tag: true },
  });
  const used = new Set(taken.map((t) => t.tag).filter(Boolean) as string[]);
  let tag = base;
  for (let n = 2; used.has(tag); n += 1) tag = `${base}-${n}`;
  await prisma.batchStudent.update({ where: { id: member.id }, data: { tag } });
}
