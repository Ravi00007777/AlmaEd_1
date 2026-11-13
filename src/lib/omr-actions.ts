'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { GRACE_MS, parseKey, scoreOmr, type KeyItem } from '@/lib/omr';
import { teacherRestrictions } from '@/lib/teacher-restrictions';

const back = (msg: string) => redirect(`/teacher/quizzes?msg=${encodeURIComponent(msg)}`);
const int = (v: FormDataEntryValue | null, min: number, max: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

// OMR tables have no relation to Batch (a table the WhatsApp relay reads), so batches are matched by id.
const myBatchIds = async (studentId: string) =>
  (await prisma.batchStudent.findMany({ where: { studentId, batch: { archivedAt: null } }, select: { batchId: true } })).map((m) => m.batchId);

/** The batch's teacher posts an OMR test. */
export async function createOmrTest(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  if ((await teacherRestrictions()).quizzes) return back('Quizzes are switched off by admin.');
  const batchId = String(formData.get('batchId') ?? '');
  const title = String(formData.get('title') ?? '').trim().slice(0, 120);
  const paperUrl = String(formData.get('paperUrl') ?? '').trim();
  const minutes = int(formData.get('minutes'), 1, 300);
  const plus = int(formData.get('plus'), 1, 20);
  const minus = int(formData.get('minus'), 0, 20);
  if (!title) return back('Give the test a title.');
  if (!/^https:\/\/\S+$/.test(paperUrl)) return back('Paste the question paper link (it starts with https://).');
  if (minutes === null || plus === null || minus === null) return back('Check the time and marks.');
  const batch = await prisma.batch.findFirst({ where: { id: batchId, teacherId: session.user.id, archivedAt: null }, select: { id: true } });
  if (!batch) return back('Pick one of your batches.');
  const parsed = parseKey(String(formData.get('key') ?? ''));
  if ('error' in parsed) return back(parsed.error);
  await prisma.omrTest.create({ data: { batchId, title, paperUrl, key: parsed.key, minutes, plus, minus, createdById: session.user.id } });
  revalidatePath('/teacher/quizzes');
  back(`Posted OMR test “${title}” with ${parsed.key.length} questions.`);
}

/** The teacher removes an OMR test nobody has started. */
export async function deleteOmrTest(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  if ((await teacherRestrictions()).quizzes) return back('Quizzes are switched off by admin.');
  const mine = await prisma.batch.findMany({ where: { teacherId: session.user.id }, select: { id: true } });
  await prisma.omrTest.deleteMany({ where: { id: String(formData.get('id') ?? ''), batchId: { in: mine.map((b) => b.id) }, attempts: { none: {} } } });
  revalidatePath('/teacher/quizzes');
}

/** A student of the batch opens the test: the timer starts once (a reload keeps it). */
export async function startOmrTest(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const test = await prisma.omrTest.findFirst({
    where: { id: String(formData.get('testId') ?? ''), batchId: { in: await myBatchIds(studentId) } },
    select: { id: true },
  });
  if (!test) return;
  await prisma.omrAttempt.createMany({ data: [{ testId: test.id, studentId }], skipDuplicates: true });
  redirect(`/student/omr/${test.id}`);
}

/** The student hands in their sheet (or the timer does); marked at once. One submit only. */
export async function submitOmrTest(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const attempt = await prisma.omrAttempt.findFirst({
    where: { testId: String(formData.get('testId') ?? ''), studentId, submittedAt: null },
    include: { test: { select: { id: true, key: true, minutes: true, plus: true, minus: true } } },
  });
  if (!attempt) return;
  const key = attempt.test.key as unknown as KeyItem[];
  const answers = key.map((_, i) => formData.getAll(`q${i}`).map(String).join('').trim().slice(0, 20));
  const r = scoreOmr(key, answers, attempt.test.plus, attempt.test.minus);
  const now = new Date();
  await prisma.omrAttempt.updateMany({
    where: { id: attempt.id, submittedAt: null },
    data: { answers, score: r.score, total: r.total, submittedAt: now, late: now.getTime() > attempt.startedAt.getTime() + attempt.test.minutes * 60_000 + GRACE_MS },
  });
  revalidatePath(`/student/omr/${attempt.test.id}`);
  redirect(`/student/omr/${attempt.test.id}`);
}
