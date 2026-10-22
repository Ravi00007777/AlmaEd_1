import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { studentGate } from '@/lib/ai-classes/access';
import { findClass } from '@/lib/ai-classes/lesson';

// AI general classes: a student's session (start, end) and progress (the beat reached, check answers).
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start'), lessonId: z.string() }),
  z.object({ action: z.literal('progress'), sessionId: z.string(), lessonId: z.string(), beatId: z.string(), check: z.object({ beatId: z.string(), correct: z.boolean() }).optional() }),
  z.object({ action: z.literal('end'), sessionId: z.string() }),
]);

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return new Response(null, { status: 401 });
  // No session before the student is in an enabled cohort and a parent has consented.
  const g = await studentGate(session.user.id);
  if (g !== 'open') return new Response(null, { status: g === 'off' ? 404 : 403 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const body = parsed.data;
  const studentId = session.user.id;

  if (body.action === 'start') {
    if (!findClass(body.lessonId)) return new Response(null, { status: 400 });
    const s = await prisma.aiClassSession.create({ data: { studentId, lessonId: body.lessonId }, select: { id: true } });
    return Response.json({ sessionId: s.id });
  }
  const own = await prisma.aiClassSession.findFirst({ where: { id: body.sessionId, studentId }, select: { id: true } });
  if (!own) return new Response(null, { status: 403 });
  if (body.action === 'end') {
    await prisma.aiClassSession.update({ where: { id: body.sessionId }, data: { endedAt: new Date() } });
    return new Response(null, { status: 204 });
  }
  const lesson = findClass(body.lessonId)?.lesson;
  if (!lesson?.beats.some((b) => b.id === body.beatId)) return new Response(null, { status: 400 });
  const where = { studentId_lessonId: { studentId, lessonId: body.lessonId } };
  const before = await prisma.aiClassProgress.findUnique({ where, select: { checks: true } });
  const checks = { ...((before?.checks as Record<string, boolean> | null) ?? {}), ...(body.check ? { [body.check.beatId]: body.check.correct } : {}) };
  await prisma.aiClassProgress.upsert({ where, create: { studentId, lessonId: body.lessonId, lastBeatId: body.beatId, checks }, update: { lastBeatId: body.beatId, checks } });
  return new Response(null, { status: 204 });
}
