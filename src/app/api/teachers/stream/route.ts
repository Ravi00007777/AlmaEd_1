import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ensureStream } from '@/lib/recordings';
import { YouTubeError } from '@/lib/youtube';

// The OBS settings (server and stream key) for the signed-in teacher, or for { teacherId } when
// admin asks. The key is fetched from YouTube each time and never stored, logged or cached.
export async function POST(request: Request) {
  const session = await auth();
  if (!session || (session.user.role !== 'TEACHER' && session.user.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }
  let teacherId = session.user.id;
  if (session.user.role === 'ADMIN') {
    const body = await request.json().catch(() => null);
    teacherId = typeof body?.teacherId === 'string' ? body.teacherId.slice(0, 40) : '';
    const teacher = teacherId ? await prisma.user.findFirst({ where: { id: teacherId, role: 'TEACHER', isActive: true } }) : null;
    if (!teacher) return NextResponse.json({ error: 'Teacher not found.' }, { status: 404 });
  }
  try {
    const s = await ensureStream(teacherId);
    return NextResponse.json({ ingestionAddress: s.server, streamKey: s.key }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[recordings] stream:', err instanceof YouTubeError ? err.reason : err instanceof Error ? err.message : err);
    return NextResponse.json({ error: err instanceof YouTubeError ? err.message : 'Could not load the stream settings.' }, { status: 502 });
  }
}
