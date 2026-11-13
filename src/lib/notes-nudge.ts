import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { batchEmails } from '@/lib/batch-emails';
import { notesMissing } from '@/lib/email-templates';
import { startOfTodayIst } from '@/lib/ist';

// After 8 am IST: one email per teacher listing yesterday's classes that have no class notes yet.
// Each class is claimed once (class_alerts_sent, kind "notes"), so later runs don't repeat it.
export async function nudgeMissingNotes(now = new Date()) {
  const today = startOfTodayIst();
  if (now.getTime() < today.getTime() + 2.5 * 3600e3) return []; // 08:00 IST = 02:30 UTC
  const classes = await prisma.class.findMany({
    where: {
      scheduledAt: { gte: new Date(today.getTime() - 864e5), lt: today },
      status: { in: ['SCHEDULED', 'COMPLETED'] },
      note: null,
      alertsSent: { none: { kind: 'notes' } },
      batch: { archivedAt: null },
    },
    include: { takenBy: true, batch: { include: { teacher: true, students: { include: { student: true } } } } },
    orderBy: { scheduledAt: 'asc' },
  });
  const byTeacher = new Map<string, { name: string; emails: string[]; classes: { batch: string; at: Date }[] }>();
  for (const cls of classes) {
    const claimed = await prisma.classAlertSent.createMany({ data: [{ classId: cls.id, kind: 'notes', at: cls.scheduledAt }], skipDuplicates: true });
    if (claimed.count !== 1) continue;
    const t = cls.takenBy ?? cls.batch.teacher;
    const emails = cls.takenBy ? [t.email, ...t.altEmails] : batchEmails(cls.batch).teacher;
    const entry = byTeacher.get(t.id) ?? { name: t.name, emails, classes: [] };
    entry.classes.push({ batch: cls.batch.name, at: cls.scheduledAt });
    byTeacher.set(t.id, entry);
  }
  const link = `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/teacher/classes`;
  for (const t of byTeacher.values()) {
    const m = notesMissing(t.name, t.classes, link);
    await sendEmails(t.emails.map((email) => ({ email })), m.subject, m.html);
  }
  return [...byTeacher.keys()].map((id) => `${id}:notes`);
}
