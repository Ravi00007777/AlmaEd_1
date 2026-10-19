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
    // ?slots=N: how many more classes the recorder has room for (left out: no limit).
    const n = Number(new URL(request.url).searchParams.get('slots') ?? NaN);
    const slots = Number.isInteger(n) && n >= 0 ? n : Infinity;
    return NextResponse.json({ jobs: await recorderJobs(new Date(), slots) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[recorder] jobs:', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'Could not load jobs.' }, { status: 500 });
  }
}
