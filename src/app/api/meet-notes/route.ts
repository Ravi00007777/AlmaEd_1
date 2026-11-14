import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { classForMeet, cleanLines, teacherFromToken } from '@/lib/meet-notes';

// The AlmaED Meet notes extension posts the class's captions so far, about once a minute: the whole
// list each time, so the latest post wins. Auth: the teacher's token from their Classes page.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const teacherId = typeof body?.token === 'string' ? await teacherFromToken(body.token) : null;
  if (!teacherId) return NextResponse.json({ error: 'Check the token from your Classes page' }, { status: 401 });

  const startedAt = new Date(Number(body.startedAt) || Date.now());
  const classId = await classForMeet(teacherId, String(body.meetCode ?? ''), startedAt);
  if (!classId) return NextResponse.json({ error: 'No class of yours on this Meet around now' }, { status: 404 });

  const lines = cleanLines(body.lines);
  if (!lines.length) return NextResponse.json({ ok: true, saved: 0 });
  await prisma.classTranscript.upsert({
    where: { classId },
    create: { classId, teacherId, lines },
    // New captions after an analysis (a class that went on) get analysed again.
    update: { lines, analysedAt: null },
  });
  return NextResponse.json({ ok: true, saved: lines.length });
}
