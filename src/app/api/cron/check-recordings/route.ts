import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { markUnstartedAutoClasses, refreshRecordings, sendAlert } from '@/lib/recordings';
import { GRACE_MS, cronAuthorized } from '@/lib/recording-status';
import { YouTubeError } from '@/lib/youtube';

export const maxDuration = 60;

// Run every 30 minutes by the GitHub Actions cron. Classes that ended over 30 minutes ago and
// aren't recorded yet are checked with YouTube: nobody streamed → MISSING; YouTube says the video
// is Public → PRIVACY_WARNING (also re-checked, until admin fixes it in YouTube Studio).
export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get('authorization'))) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await prisma.classRecording.findMany({
    where: { status: { in: ['CREATED', 'LIVE', 'PRIVACY_WARNING'] }, endsAt: { lt: new Date(Date.now() - GRACE_MS) } },
    select: { id: true, videoId: true, status: true, endsAt: true, isTest: true, title: true, botStreamId: true },
    take: 500,
  });
  let changed;
  try {
    changed = await refreshRecordings(rows);
  } catch (err) {
    // Quota or a broken connection: say so in the job log (and the alert) instead of hiding it.
    const message = err instanceof YouTubeError ? err.message : err instanceof Error ? err.message : String(err);
    await sendAlert(`AlmaED recordings check failed: ${message}`);
    return NextResponse.json({ error: message }, { status: 502 });
  }

  // Alert once, when a recording turns missing or public; test streams never alert.
  const bad = changed.filter((r) => !r.isTest && (r.next === 'MISSING' || r.next === 'PRIVACY_WARNING'));
  if (bad.length) {
    const titles = new Map(rows.map((r) => [r.id, r.title]));
    const lines = bad.map((r) => `${r.next === 'MISSING' ? 'No recording' : 'PUBLIC video, make it unlisted now'}: ${titles.get(r.id)}`);
    await sendAlert(`AlmaED recordings:\n${lines.join('\n')}\nSee Admin → Recordings.`);
  }

  // Automatic-recording classes that never got a broadcast have no row above: alert them here.
  const unstarted = await markUnstartedAutoClasses();
  if (unstarted.length) await sendAlert(`AlmaED recordings, never started (YouTube error or recorder down):\n${unstarted.join('\n')}\nSee Admin → Recordings.`);
  return NextResponse.json({ checked: rows.length, changed: changed.length, alerted: bad.length + unstarted.length });
}
