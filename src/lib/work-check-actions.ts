'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { CHECKS_PER_DAY, PHOTO_CHECK_DAYS, checkWork, type StoredCheck } from '@/lib/work-check';

// A check left "checking" this long was cut off (the function stopped): the next view starts it again.
const STALE_MS = 90_000;

const photoChecksToday = (studentId: string) =>
  prisma.aiLessonUse.count({ where: { visitor: `photo:${studentId}`, createdAt: { gt: new Date(Date.now() - 24 * 3600e3) } } });

/** The batch's teacher (or null) and the message, for a photo a student sent in its doubt chat. */
async function studentPhoto(messageId: string) {
  const [m] = await prisma.$queryRaw<{ batchId: string; studentId: string; teacherId: string; imageUrl: string; body: string | null }[]>`
    SELECT m."batchId", m."studentId", b."teacherId", m."imageUrl", m.body
    FROM "DoubtMessage" m JOIN "Batch" b ON b.id = m."batchId"
    WHERE m.id = ${messageId} AND m."imageUrl" IS NOT NULL AND m."senderId" = m."studentId"
  `;
  return m ?? null;
}

async function recentPhoto(messageId: string) {
  const [r] = await prisma.$queryRaw<{ ok: boolean }[]>`
    SELECT "createdAt" > now() - make_interval(days => ${PHOTO_CHECK_DAYS}) AS ok FROM "DoubtMessage" WHERE id = ${messageId}
  `;
  return !!r?.ok;
}

const save = (messageId: string, check: StoredCheck) =>
  prisma.$executeRaw`UPDATE "DoubtMessage" SET "aiCheck" = ${JSON.stringify(check)}::jsonb WHERE id = ${messageId}`;

/**
 * Batch doubt chat: the AI checks a student's photo when their teacher opens the thread. Runs once
 * per photo (the first viewer claims it); the result waits for the teacher to send it.
 */
export async function checkDoubtPhoto(messageId: string) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  const m = await studentPhoto(messageId);
  if (!m || m.teacherId !== session.user.id || !(await recentPhoto(messageId))) return;

  const claimed = await prisma.$executeRaw`
    UPDATE "DoubtMessage" SET "aiCheck" = ${JSON.stringify({ state: 'checking', at: Date.now() })}::jsonb
    WHERE id = ${messageId} AND ("aiCheck" IS NULL OR ("aiCheck"->>'state' = 'checking' AND ("aiCheck"->>'at')::bigint < ${Date.now() - STALE_MS}))
  `;
  if (!claimed) return;

  const apiKey = process.env.GEMINI_API_KEY;
  let check: StoredCheck;
  if (!apiKey) check = { state: 'failed', reason: 'The AI check is off (no Gemini key).' };
  else if ((await photoChecksToday(m.studentId)) >= CHECKS_PER_DAY)
    check = { state: 'failed', reason: `This student has had ${CHECKS_PER_DAY} AI photo checks today.` };
  else {
    try {
      const photo = await fetch(m.imageUrl, { signal: AbortSignal.timeout(15_000) });
      if (!photo.ok) throw new Error(`photo HTTP ${photo.status}`);
      const type = photo.headers.get('content-type') ?? 'image/jpeg';
      check = { state: 'done', ...(await checkWork(Buffer.from(await photo.arrayBuffer()), type, apiKey, m.body ?? undefined)) };
      await prisma.aiLessonUse.create({ data: { visitor: `photo:${m.studentId}` } });
    } catch (err) {
      console.error('[work-check] doubt photo failed:', err instanceof Error ? err.message : err);
      check = { state: 'failed', reason: 'The AI couldn’t check this photo.' };
    }
  }
  await save(messageId, check);
  revalidatePath(`/teacher/batches/${m.batchId}`);
}

/** The teacher sends the AI's check of a photo to the student (it then shows under their photo). */
export async function sendCheckToStudent(messageId: string) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return { error: 'Not authorized.' };
  const m = await studentPhoto(messageId);
  if (!m || m.teacherId !== session.user.id) return { error: 'Not authorized for this batch.' };
  await prisma.$executeRaw`
    UPDATE "DoubtMessage" SET "aiCheckSentAt" = now() WHERE id = ${messageId} AND "aiCheck"->>'state' = 'done'
  `;
  revalidatePath(`/teacher/batches/${m.batchId}`);
  revalidatePath(`/student/batches/${m.batchId}`);
  return { error: undefined };
}
