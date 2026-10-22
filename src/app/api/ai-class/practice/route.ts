import { z } from 'zod';
import { auth } from '@/lib/auth';
import { studentGate } from '@/lib/ai-classes/access';
import { masteryOf, act, loadAttempt, startAttempt } from '@/lib/ai-classes/practice';
import { nextStep, pickQuestion } from '@/lib/ai-classes/mastery';
import { BANKS, findQuestion } from '@/lib/ai-classes/questions';
import { prisma } from '@/lib/prisma';

// AI general classes: practice questions with the hint ladder (src/lib/ai-classes/practice.ts).
//   start   a lesson beat's question          next    the next-best question for this student
//   answer  marks an answer (exact, in code)  hint / showMe   one ladder step
//   similar a new question like this one (after its solution was shown)
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('start'), lessonId: z.string(), questionId: z.string() }),
  z.object({ action: z.literal('next'), lessonId: z.string(), struggledOn: z.string().optional() }),
  z.object({ action: z.literal('answer'), attemptId: z.string(), answer: z.string().max(20) }),
  z.object({ action: z.literal('hint'), attemptId: z.string() }),
  z.object({ action: z.literal('showMe'), attemptId: z.string() }),
  z.object({ action: z.literal('similar'), attemptId: z.string() }),
]);

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return new Response(null, { status: 401 });
  const studentId = session.user.id;
  const g = await studentGate(studentId);
  if (g !== 'open') return new Response(null, { status: g === 'off' ? 404 : 403 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const body = parsed.data;

  if (body.action === 'start') {
    const q = findQuestion(body.lessonId, body.questionId);
    return q ? Response.json({ view: await startAttempt(studentId, body.lessonId, q) }) : new Response(null, { status: 400 });
  }
  if (body.action === 'next') {
    const bank = BANKS[body.lessonId];
    if (!bank) return new Response(null, { status: 400 });
    const recent = await prisma.aiClassAttempt.findMany({ where: { studentId, lessonId: body.lessonId }, orderBy: { startedAt: 'desc' }, take: 10, select: { questionId: true } });
    const nextUp = nextStep(bank.concepts, await masteryOf(studentId, body.lessonId), body.struggledOn);
    const q = pickQuestion(bank.questions, nextUp.conceptId, nextUp.difficulty, recent.map((r) => r.questionId))!;
    return Response.json({ view: await startAttempt(studentId, body.lessonId, q), remedialBeat: nextUp.remedialBeat });
  }
  const found = await loadAttempt(studentId, body.attemptId);
  if (!found) return new Response(null, { status: 404 });
  const { attempt, question } = found;
  if (body.action === 'similar') {
    const recent = [question.id];
    const q = pickQuestion(BANKS[attempt.lessonId]!.questions, question.conceptId, question.difficulty, recent)!;
    return Response.json({ view: await startAttempt(studentId, attempt.lessonId, q) });
  }
  const action = body.action === 'answer' ? { type: 'answer' as const, answer: body.answer } : { type: body.action };
  return Response.json(await act(attempt, question, action));
}
