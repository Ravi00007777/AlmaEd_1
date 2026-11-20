import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { classForMeet, teacherFromToken } from '@/lib/meet-notes';

const MAX_PIECE = 3e6; // bytes: 5 minutes of Opus at 12 kbps is about 0.5 MB

// The AlmaED Meet notes extension posts the teacher's microphone during a class, one 5-minute piece
// of audio at a time (base64 webm). Kept until the class's AI report is written, then deleted
// (analyseTranscripts in meet-notes.ts). Auth: the teacher's token from their Classes page.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const teacherId = typeof body?.token === 'string' ? await teacherFromToken(body.token) : null;
  // Logged so a failed save can be traced in Vercel's logs (no audio is logged).
  if (!teacherId) console.log('meet-notes: bad token');
  if (!teacherId) return NextResponse.json({ error: 'Check the token from your Classes page' }, { status: 401 });

  const startedAt = new Date(Number(body.startedAt) || Date.now());
  const classId = await classForMeet(teacherId, String(body.meetCode ?? ''), startedAt);
  if (!classId) console.log('meet-notes: no class', body.meetCode, startedAt.toISOString());
  if (!classId) return NextResponse.json({ error: 'No class of yours on this Meet around now' }, { status: 404 });

  const pieceAt = new Date(Number(body.pieceAt));
  const audio = typeof body.audio === 'string' ? Buffer.from(body.audio, 'base64') : null;
  if (Number.isNaN(pieceAt.getTime()) || !audio?.length || audio.length > MAX_PIECE) return NextResponse.json({ error: 'Bad audio piece' }, { status: 400 });

  await prisma.classAudio.upsert({
    where: { classId_startedAt: { classId, startedAt: pieceAt } },
    create: { classId, startedAt: pieceAt, audio },
    update: { audio },
  });
  // The report is written once nothing new has come for a while; new audio after a report makes a new one.
  await prisma.classTranscript.upsert({ where: { classId }, create: { classId, teacherId, lines: [] }, update: { analysedAt: null } });
  const pieces = await prisma.classAudio.count({ where: { classId } });
  console.log('meet-notes: saved', classId, pieces, audio.length);
  return NextResponse.json({ ok: true, pieces });
}
