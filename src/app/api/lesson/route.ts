import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { writeSolution } from '@/lib/ai-lesson';

const PER_DAY = 3;

// Home page: an AI-written solution for a typed doubt, 3 per visitor per day. Any problem (no key,
// over the limit, Gemini down, an off-topic doubt) answers { fallback } and the page says why.
export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ fallback: 'unavailable' });

  const body = await request.json().catch(() => null);
  const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 160) : '';
  if (question.length < 3) return NextResponse.json({ fallback: 'empty' }, { status: 400 });

  // The visitor, as a hash of their IP address (never stored as is).
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
  const visitor = createHash('sha256').update(`${ip}|${process.env.NEXTAUTH_SECRET ?? ''}`).digest('hex');

  try {
    const since = new Date(Date.now() - 24 * 3600e3);
    const used = await prisma.aiLessonUse.count({ where: { visitor, createdAt: { gt: since } } });
    if (used >= PER_DAY) return NextResponse.json({ fallback: 'limit' });

    const solution = await writeSolution(question, apiKey);
    if (!solution) return NextResponse.json({ fallback: 'off-topic' });

    await prisma.aiLessonUse.create({ data: { visitor } });
    return NextResponse.json({ solution, left: PER_DAY - used - 1 });
  } catch (err) {
    console.error('[lesson] AI solution failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ fallback: 'error' });
  }
}
