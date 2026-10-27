import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { firstSentenceApart, spokenLine, spokenLines, writeSolution, type Earlier, type Solution } from '@/lib/ai-lesson';
import { storedAnswer } from '@/lib/fraction-doubts';
import { solveFraction } from '@/lib/fraction-solver';
import { anotherExample, followUpKind, slower } from '@/lib/follow-up';
import { isLang, type Lang } from '@/lib/lang';

// The class's language (src/lib/lang.ts): Hindi and Hinglish answers come from Gemini in that language;
// the instant answers (the fraction solver, the ready answers) are English-only. Their voice is the
// device's own (the server's recorded voice is English), so their lines carry no voice address.
const LANGUAGE: Record<Lang, string> = {
  en: '',
  hi: '\n\nWrite every spoken line, board line, answer, quiz question, option and hint in simple Hindi in Devanagari script, as a kind teacher speaks to a Class 5 child in India. Keep numbers and fractions as digits (3/4).',
  hinglish: '\n\nWrite every spoken line, board line, answer, quiz question, option and hint in Hinglish: Hindi in Roman script, keeping maths words in English (fraction, equal parts, one fourth, numerator), the way Indian students chat. Keep numbers and fractions as digits (3/4).',
};
import { trialOver } from '@/lib/trial';

// Google's free tier allows only so many answers a day for the whole app (per model; ai-lesson.ts
// moves on to the next model when one runs out), so each student gets 10.
const PER_DAY = 10;

// Student AI class: the AI teacher's worked solution for a doubt, from the fastest source that has
// it: a fraction sum worked out in code (exact), a ready answer (hand-checked, recorded voice), else
// Gemini with the class's material (checked: a wrong sum is never shown). The first two are instant,
// free and not counted. Any problem (no key, over the limit, Gemini down, an off-topic doubt)
// answers { fallback } and the page says why.
export async function POST(request: Request) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return NextResponse.json({ fallback: 'unavailable' }, { status: 401 });
  // A free trial that has ended gets no more AI answers (the page offers a way to continue).
  if (trialOver(session.user.trialEndsAt)) return NextResponse.json({ fallback: 'unavailable' }, { status: 403 });

  const body = await request.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 300) : '';
  const topic = typeof body?.topic === 'string' ? body.topic.trim().slice(0, 60) : '';
  if (question.length < 3) return NextResponse.json({ fallback: 'empty' }, { status: 400 });
  const earlier = earlierAnswer(body?.earlier);
  const lang: Lang = isLang(body?.lang) ? body.lang : 'en';
  const en = lang === 'en';
  const voiced = <T extends { url: string }>(lines: T[]) => (en ? lines : lines.map((l) => ({ ...l, url: '' })));

  const visitor = `student:${session.user.id}`;
  try {
    const since = new Date(Date.now() - 24 * 3600e3);
    const used = await prisma.aiLessonUse.count({ where: { visitor, createdAt: { gt: since } } });
    // `asked`: the doubt this answers, for the next follow-up (a new example's own sum; the same doubt when replayed).
    const live = (solution: Solution, left: number, asked = question) => NextResponse.json({ solution, lines: voiced(spokenLines(solution, session.user.id)), left, asked });
    // A follow-up to the last answer: "another example" of a sum is made and worked out here; for "I
    // didn't get it" the same working is replayed slowly, else (an AI answer) the AI explains it again.
    const kind = earlier && en ? followUpKind(question) : null;
    const before = earlier && en && (storedAnswer(earlier.question) ?? solveFraction(earlier.question));
    const replay = kind === 'again' && before ? slower(before) : null;
    if (kind === 'another' && earlier) {
      const example = anotherExample(earlier.question);
      if (example) return live(firstSentenceApart(example.solution), Math.max(0, PER_DAY - used), example.question);
    }
    // A sum is worked out first (exact); a ready answer only for a doubt that isn't one. "What is 1/4"
    // is answered in code too, unless a hand-written answer covers it ("what is one fourth").
    const ready = kind || !en ? null : storedAnswer(question);
    const solved = en ? solveFraction(question) : null;
    if (solved && !(ready && solved.title.startsWith('What '))) return live(firstSentenceApart(solved), Math.max(0, PER_DAY - used));
    if (ready) return NextResponse.json({ solution: ready, lines: spokenLines(ready, session.user.id, true), left: Math.max(0, PER_DAY - used), asked: question });
    // At once: Gemini takes a few seconds.
    if (replay) return live(replay, Math.max(0, PER_DAY - used), earlier!.question);
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ fallback: 'unavailable' });
    if (used >= PER_DAY) return NextResponse.json({ fallback: 'limit' });

    const ask = (topic ? `${question} (asked during a class on ${topic})` : question) + LANGUAGE[lang];
    const asked = kind && earlier ? earlier.question : question;
    // A page loaded before streaming existed (a tab left open over an update) reads one JSON answer.
    if (!request.headers.get('accept')?.includes('application/x-ndjson')) {
      const solution = await writeSolution(ask, apiKey, earlier);
      if (!solution) return NextResponse.json({ fallback: 'off-topic' });
      await prisma.aiLessonUse.create({ data: { visitor } });
      return live(firstSentenceApart(solution), PER_DAY - used - 1, asked);
    }
    // Streamed as JSON lines: { first } (the answer's first line and its voice) as soon as Gemini has
    // written it, so the teacher starts in about 2 s, then the whole answer (or { fallback }).
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (o: object) => controller.enqueue(encoder.encode(`${JSON.stringify(o)}\n`));
        try {
          const solution = await writeSolution(ask, apiKey, earlier, (text) =>
            send({ first: voiced([spokenLine(text, session.user.id)])[0]! }),
          );
          if (!solution) send({ fallback: 'off-topic' });
          else {
            await prisma.aiLessonUse.create({ data: { visitor } });
            // A follow-up the AI answered is still about the earlier doubt.
            const s = firstSentenceApart(solution);
            send({ solution: s, lines: voiced(spokenLines(s, session.user.id)), left: PER_DAY - used - 1, asked });
          }
        } catch (err) {
          console.error('[lesson] AI solution failed:', err instanceof Error ? err.message : err);
          send({ fallback: 'error' });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[lesson] AI solution failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ fallback: 'error' });
  }
}

// The answer the student just had (sent back by the class with the next doubt), kept short.
function earlierAnswer(raw: unknown): Earlier | undefined {
  const e = raw as Partial<Record<keyof Earlier, unknown>> | null | undefined;
  if (typeof e?.question !== 'string' || typeof e.answer !== 'string' || !Array.isArray(e.said)) return undefined;
  const said = e.said.filter((s): s is string => typeof s === 'string').slice(0, 10).map((s) => s.slice(0, 200));
  return { question: e.question.slice(0, 300), answer: e.answer.slice(0, 200), said };
}
