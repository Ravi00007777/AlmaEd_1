import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { RecordingError, startRecording } from '@/lib/recordings';
import { isCuid } from '@/lib/recording-status';
import { YouTubeError } from '@/lib/youtube';

// "Start class and recording" (teacher for their own class, admin for any), or "Test my setup"
// ({ test: true }, teachers). /api routes skip the middleware, so every check is here.
export async function POST(request: Request) {
  const session = await auth();
  if (!session || (session.user.role !== 'TEACHER' && session.user.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const classId = typeof body?.classId === 'string' ? body.classId : '';
  const test = body?.test === true;
  if (!test && !isCuid(classId)) return NextResponse.json({ error: 'Bad class id.' }, { status: 400 });

  try {
    const result = await startRecording(session.user, {
      classId,
      test,
      minutes: body?.durationMinutes,
      consentConfirmed: body?.consentConfirmed === true,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof RecordingError) return NextResponse.json({ error: err.message }, { status: err.code });
    if (err instanceof YouTubeError) {
      console.error('[recordings] start:', err.reason);
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    console.error('[recordings] start:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not start the recording.' }, { status: 500 });
  }
}
