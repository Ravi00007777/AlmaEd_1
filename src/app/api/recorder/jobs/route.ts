import { NextResponse } from 'next/server';
import { recorderJobs } from '@/lib/recordings';
import { cronAuthorized } from '@/lib/recording-status';

export const maxDuration = 60;

// The AlmaEd recorder (Oracle server, almaed-recorder repo) asks for its classes every minute.
// RECORDER_SECRET only: the answer holds Meet links and stream keys. Never cached, never logged.
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get('authorization'), process.env.RECORDER_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    return NextResponse.json({ jobs: await recorderJobs() }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[recorder] jobs:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not load jobs.' }, { status: 500 });
  }
}
