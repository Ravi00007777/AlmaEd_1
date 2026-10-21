import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { normalise } from '@/lib/fraction-solver';
import { studentGate } from '@/lib/ai-classes/access';
import { answerDoubt, type DoubtEvent } from '@/lib/ai-classes/doubt';
import { readMessage } from '@/lib/ai-classes/ladder';
import { act, loadAttempt, type Feedback, type PracticeView } from '@/lib/ai-classes/practice';
import { findClass } from '@/lib/ai-classes/lesson';
import { doubtLimit } from '@/lib/ai-classes/limits';
import { scrub } from '@/lib/ai-classes/safety';

// AI general classes: Almo's answer to a doubt, streamed as NDJSON events (src/lib/ai-classes/doubt.ts)
// so the class speaks the first sentence while the rest is written. Students only. Only the doubt's
// text is stored (scrubbed), with the answer; never audio, never sent with the student's name.
// While a practice question is open (attemptId), the doubt is practice help: the server reads it
// (ladder.ts readMessage): a guess is marked as an attempt, a plea for the answer is one more hint,
// anything else is coached by the model without the answer. The model's own label is advisory only.
export const maxDuration = 30;

const Body = z.object({
  lessonId: z.string(),
  beatId: z.string(),
  sessionId: z.string().max(40),
  question: z.string().trim().min(2).max(300),
  recentTurns: z.array(z.object({ question: z.string().max(300), answer: z.string().max(600) })).max(4).default([]),
  attemptId: z.string().max(40).optional(),
});

type Event = DoubtEvent | { type: 'limit'; reason: 'slow' | 'daily' } | { type: 'ladder'; view: PracticeView; feedback: Feedback | null };
const line = (e: Event) => `${JSON.stringify(e)}\n`;

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return new Response(null, { status: 401 });
  const g = await studentGate(session.user.id);
  if (g !== 'open') return new Response(null, { status: g === 'off' ? 404 : 403 });
  const body = Body.safeParse(await request.json().catch(() => null));
  const cls = body.success ? findClass(body.data.lessonId) : null;
  if (!body.success || !cls) return new Response(null, { status: 400 });
  const { beatId, sessionId, question, recentTurns, attemptId } = body.data;
  const studentId = session.user.id;
  const own = await prisma.aiClassSession.findFirst({ where: { id: sessionId, studentId }, select: { id: true } });
  if (!own) return new Response(null, { status: 403 });

  const headers = { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' };
  const limit = await doubtLimit(studentId);
  if (limit) return new Response(line({ type: 'limit', reason: limit }), { headers });

  const practice = attemptId ? await loadAttempt(studentId, attemptId) : null;
  const open = practice && !practice.attempt.solved && !practice.attempt.revealed ? practice : null;
  if (open) {
    const said = readMessage(question, normalise);
    if (said.kind !== 'talk') {
      const result = await act(open.attempt, open.question, said.kind === 'attempt' ? { type: 'answer', answer: said.answer } : { type: 'hint' });
      await prisma.aiClassTurn.create({ data: { sessionId, studentId, beatId, question: scrub(question), answer: `[practice ${said.kind}]` } }).catch(() => {});
      return new Response(line({ type: 'ladder', ...result }), { headers });
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const said: string[] = [];
      let flag: string | null = null;
      try {
        const coaching = open ? { question: open.question, level: open.attempt.hintLevel } : undefined;
        for await (const e of answerDoubt(cls.lesson, beatId, question, recentTurns, undefined, request.signal, coaching)) {
          controller.enqueue(encoder.encode(line(e)));
          if (e.type === 'sentence') said.push(e.text);
          if (e.type === 'redirect') {
            said.push(e.text);
            flag = e.reason;
          }
          if (e.type === 'fallback') flag = e.reason;
        }
      } finally {
        controller.close();
        await prisma.aiClassTurn
          .create({ data: { sessionId, studentId, beatId, question: scrub(question), answer: said.join(' ').slice(0, 2000), flagged: !!flag, reason: flag } })
          .catch((err) => console.error('[ai-class] saving the doubt failed:', err instanceof Error ? err.message : err));
      }
    },
  });
  return new Response(stream, { headers });
}
