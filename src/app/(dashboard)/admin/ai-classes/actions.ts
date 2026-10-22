'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { insights, summaryDraft, weekStart } from '@/lib/ai-classes/insights';
import { masteryOf } from '@/lib/ai-classes/practice';
import { BANKS } from '@/lib/ai-classes/questions';

// AI general classes, admin: founding cohorts, seat requests, and the weekly parent summaries
// (drafted from numbers, edited and approved by a mentor here; nothing is ever sent from the app).
const PATH = '/admin/ai-classes';
const LESSON = 'class5-fractions';

async function admin() {
  const session = await auth();
  return session?.user.role === 'ADMIN' ? session.user : null;
}

export async function createCohort(formData: FormData) {
  if (!(await admin())) return;
  const name = z.string().trim().min(1).max(80).safeParse(formData.get('name'));
  if (name.success) await prisma.aiClassCohort.create({ data: { name: name.data } });
  revalidatePath(PATH);
}

export async function toggleCohort(formData: FormData) {
  if (!(await admin())) return;
  const id = String(formData.get('id'));
  const c = await prisma.aiClassCohort.findUnique({ where: { id }, select: { enabled: true } });
  if (c) await prisma.aiClassCohort.update({ where: { id }, data: { enabled: !c.enabled } });
  revalidatePath(PATH);
}

/** Approve (into a cohort) or decline a seat request. */
export async function decideSeat(formData: FormData) {
  if (!(await admin())) return;
  const r = await prisma.aiClassSeatRequest.findUnique({ where: { id: String(formData.get('id')) } });
  if (!r || r.status !== 'pending') return;
  const cohortId = String(formData.get('cohortId') ?? '');
  const approve = formData.get('decision') === 'approve' && cohortId;
  if (approve) {
    await prisma.aiClassCohortMember.upsert({ where: { cohortId_studentId: { cohortId, studentId: r.studentId } }, create: { cohortId, studentId: r.studentId }, update: {} });
  }
  await prisma.aiClassSeatRequest.update({ where: { id: r.id }, data: { status: approve ? 'approved' : 'declined', decidedAt: new Date() } });
  revalidatePath(PATH);
}

/** Drafts this week's summary for every cohort member that has none yet (approved ones are kept). */
export async function draftSummaries() {
  if (!(await admin())) return;
  const since = weekStart();
  const members = await prisma.aiClassCohortMember.findMany({ distinct: ['studentId'], select: { studentId: true } });
  const ids = members.map((m) => m.studentId);
  const [users, attempts, sessions, turns, existing] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } }),
    prisma.aiClassAttempt.findMany({ where: { studentId: { in: ids }, startedAt: { gte: since } } }),
    prisma.aiClassSession.findMany({ where: { studentId: { in: ids }, startedAt: { gte: since } } }),
    prisma.aiClassTurn.findMany({ where: { studentId: { in: ids }, createdAt: { gte: since } }, select: { studentId: true, flagged: true } }),
    prisma.aiClassSummary.findMany({ where: { weekStart: since }, select: { studentId: true } }),
  ]);
  const done = new Set(existing.map((s) => s.studentId));
  for (const u of users) {
    if (done.has(u.id)) continue;
    const text = summaryDraft(u.name.split(' ')[0] ?? u.name, insights(u.id, attempts, sessions, turns), await masteryOf(u.id, LESSON), BANKS[LESSON]!.concepts);
    await prisma.aiClassSummary.create({ data: { studentId: u.id, weekStart: since, text } });
  }
  revalidatePath(PATH);
}

export async function approveSummary(formData: FormData) {
  const me = await admin();
  if (!me) return;
  const text = z.string().trim().min(1).max(2000).safeParse(formData.get('text'));
  if (!text.success) return;
  await prisma.aiClassSummary.update({ where: { id: String(formData.get('id')) }, data: { text: text.data, status: 'approved', approvedBy: me.id, approvedAt: new Date() } });
  revalidatePath(PATH);
}
