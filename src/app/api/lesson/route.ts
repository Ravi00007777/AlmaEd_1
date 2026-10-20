import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { firstSentenceApart, spokenLines, writeSolution } from '@/lib/ai-lesson';
import { storedAnswer } from '@/lib/fraction-doubts';
import { solveFraction } from '@/lib/fraction-solver';

// Google's free tier allows only so many answers a day for the whole app (per model; ai-lesson.ts
// moves on to the next model when one runs out), so each student gets 10.
const PER_DAY = 10;

// Student AI class: the AI teacher's worked solution for a doubt, from the fastest source that has
// it: a ready answer (hand-checked, recorded voice), a fraction sum worked out in code (exact), else
// Gemini with the class's material (checked: a wrong sum is never shown). The first two are instant,
// free and not counted. Any problem (no key, over the limit, Gemini down, an off-topic doubt)
// answers { fallback } and the page says why.
export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return NextResponse.json({ fallback: 'unavailable' }, { status: 401 });

  const body = await request.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 300) : '';
  const topic = typeof body?.topic === 'string' ? body.topic.trim().slice(0, 60) : '';
  if (question.length < 3) return NextResponse.json({ fallback: 'empty' }, { status: 400 });

  const visitor = `student:${session.user.id}`;
  try {
    const since = new Date(Date.now() - 24 * 3600e3);
    const used = await prisma.aiLessonUse.count({ where: { visitor, createdAt: { gt: since } } });
    const ready = storedAnswer(question);
    if (ready) return NextResponse.json({ solution: ready, lines: spokenLines(ready, session.user.id, true), left: Math.max(0, PER_DAY - used) });
    const solved = solveFraction(question);
    if (solved) {
      const live = firstSentenceApart(solved);
      return NextResponse.json({ solution: live, lines: spokenLines(live, session.user.id), left: Math.max(0, PER_DAY - used) });
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ fallback: 'unavailable' });
    if (used >= PER_DAY) return NextResponse.json({ fallback: 'limit' });

    const solution = await writeSolution(topic ? `${question} (asked during a class on ${topic})` : question, apiKey);
    if (!solution) return NextResponse.json({ fallback: 'off-topic' });

    await prisma.aiLessonUse.create({ data: { visitor } });
    const live = firstSentenceApart(solution);
    return NextResponse.json({ solution: live, lines: spokenLines(live, session.user.id), left: PER_DAY - used - 1 });
  } catch (err) {
    console.error('[lesson] AI solution failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ fallback: 'error' });
  }
}
