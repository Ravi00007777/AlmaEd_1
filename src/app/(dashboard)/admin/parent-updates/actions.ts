'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { weekStart } from '@/lib/ai-classes/insights';
import { CHECK_LESSON } from '@/lib/fraction-check';
import { UPDATE_STATUS, parentUpdateDraft, weekLabel, type WeekStats } from '@/lib/parent-update';

// Admin → Parent updates: last week's progress message for each student's parents, drafted from
// the numbers, edited and approved here, and sent to the student's WhatsApp group by the relay.
const PATH = '/admin/parent-updates';
const DAY = 86_400_000;

async function admin() {
  const session = await auth();
  return session?.user.role === 'ADMIN' ? session.user : null;
}

/** Monday 00:00 (UTC, like the AI classes' summaries) of last week: the last full week. */
export async function lastWeek(now = new Date()) {
  return new Date(weekStart(now).getTime() - 7 * DAY);
}

/** Drafts last week's update for every active student who has a batch; drafts a mentor already has are kept. */
export async function draftWeek() {
  if (!(await admin())) return;
  const from = await lastWeek();
  const to = new Date(from.getTime() + 7 * DAY);
  const students = await prisma.user.findMany({
    where: { role: 'STUDENT', isActive: true, batchMemberships: { some: { batch: { archivedAt: null } } } },
    select: { id: true, name: true, batchMemberships: { where: { batch: { archivedAt: null } }, select: { batch: { select: { id: true, teacher: { select: { name: true } } } } } } },
  });
  const ids = students.map((s) => s.id);
  const inWeek = { gte: from, lt: to };
  const [existing, classes, attempts, lessonUses, turns, messages] = await Promise.all([
    prisma.aiClassSummary.findMany({ where: { weekStart: from, studentId: { in: ids } }, select: { studentId: true } }),
    prisma.class.findMany({ where: { scheduledAt: { ...inWeek, lte: new Date() }, status: { in: ['SCHEDULED', 'COMPLETED'] } }, select: { batchId: true } }),
    prisma.aiClassAttempt.findMany({ where: { studentId: { in: ids } }, select: { studentId: true, lessonId: true, attempts: true, solved: true, startedAt: true } }).catch(() => []),
    prisma.aiLessonUse.findMany({ where: { createdAt: inWeek, visitor: { in: ids.map((id) => `student:${id}`) } }, select: { visitor: true } }),
    prisma.aiClassTurn.findMany({ where: { createdAt: inWeek, studentId: { in: ids } }, select: { studentId: true } }).catch(() => []),
    prisma.doubtMessage.findMany({ where: { createdAt: inWeek, studentId: { in: ids } }, select: { studentId: true, senderId: true } }),
  ]);
  const have = new Set(existing.map((e) => e.studentId));
  const week = weekLabel(from);
  for (const s of students) {
    if (have.has(s.id)) continue;
    const batches = new Set(s.batchMemberships.map((m) => m.batch.id));
    const mine = attempts.filter((a) => a.studentId === s.id);
    const rounds = mine.filter((a) => a.lessonId === 'fraction-games' && a.startedAt >= from && a.startedAt < to);
    // The Fractions check: the latest of each kind, shown when one was taken this week.
    const latest = (lessonId: string) => {
      const rows = mine.filter((a) => a.lessonId === lessonId);
      const at = Math.max(0, ...rows.map((r) => r.startedAt.getTime()));
      const last = rows.filter((r) => r.startedAt.getTime() === at);
      return last.length ? { score: last.filter((r) => r.solved).length, at } : undefined;
    };
    const pre = latest(CHECK_LESSON.pre);
    const post = latest(CHECK_LESSON.post);
    const checkedThisWeek = [pre, post].some((c) => c && c.at >= from.getTime() && c.at < to.getTime());
    const stats: WeekStats = {
      liveClasses: classes.filter((c) => batches.has(c.batchId)).length,
      teachers: [...new Set(s.batchMemberships.map((m) => m.batch.teacher.name.split(' ')[0]!))],
      gameRounds: rounds.length,
      firstTry: rounds.length ? rounds.filter((r) => r.solved && r.attempts === 1).length / rounds.length : null,
      aiDoubts: lessonUses.filter((u) => u.visitor === `student:${s.id}`).length + turns.filter((t) => t.studentId === s.id).length,
      teacherDoubts: messages.filter((m) => m.studentId === s.id && m.senderId === s.id).length,
      check: checkedThisWeek ? { pre: pre?.score, post: post?.score } : undefined,
    };
    await prisma.aiClassSummary.create({ data: { studentId: s.id, weekStart: from, text: parentUpdateDraft(s.name.split(' ')[0] ?? s.name, week, stats) } });
  }
  revalidatePath(PATH);
}

const text = z.string().trim().min(10).max(1500);

/** Keeps the mentor's edit, still a draft. */
export async function saveUpdate(formData: FormData) {
  if (!(await admin())) return;
  const t = text.safeParse(formData.get('text'));
  if (!t.success) return;
  await prisma.aiClassSummary.updateMany({ where: { id: String(formData.get('id')), status: { in: [UPDATE_STATUS.draft, 'approved', 'failed'] } }, data: { text: t.data } });
  revalidatePath(PATH);
}

/** Approves the message as edited: the relay sends it to the student's WhatsApp group within a minute. */
export async function approveAndSend(formData: FormData) {
  const me = await admin();
  if (!me) return;
  const t = text.safeParse(formData.get('text'));
  if (!t.success) return;
  await prisma.aiClassSummary.updateMany({
    where: { id: String(formData.get('id')), status: { in: [UPDATE_STATUS.draft, 'approved', 'failed'] } },
    data: { text: t.data, status: UPDATE_STATUS.send, approvedBy: me.id, approvedAt: new Date() },
  });
  revalidatePath(PATH);
}
