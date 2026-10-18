import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { RecordingError, recordingFor } from '@/lib/recordings';
import { isCuid } from '@/lib/recording-status';

// A class's recording for the player: admin, the teacher who taught it, the batch's students.
// "test" is the signed-in teacher's latest test stream. The video id only comes back once there
// is something to play.
export async function GET(_request: Request, { params }: { params: { classId: string } }) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Not signed in.' }, { status: 401 });
  const { classId } = params;
  if (classId !== 'test' && !isCuid(classId)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  try {
    return NextResponse.json(await recordingFor(session.user, classId), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (err) {
    if (err instanceof RecordingError) return NextResponse.json({ error: err.message }, { status: err.code });
    console.error('[recordings] video:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not load the recording.' }, { status: 500 });
  }
}
