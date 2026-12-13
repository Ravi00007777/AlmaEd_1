import { prisma } from '@/lib/prisma';
import { CLASS_MINUTES } from '@/lib/class-status';
import { analyse, scrub } from '@/lib/meet-notes';

// The Zoom dashboard's AI class reports (lib/workspace.ts): the same report as Meet classes get from
// Gemini's notes (gemini-notes.ts), from Zoom instead: the meeting's cloud-recording transcript, else
// its AI Companion meeting summary, through a Zoom Server-to-Server OAuth app.
//
// Not live until the app's credentials are set (Vercel): ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID,
// ZOOM_CLIENT_SECRET. Until then it reads and writes nothing (no made-up data) and Class reports on
// the Zoom dashboard says so. The Zoom account needs cloud recording with audio transcripts on (or AI
// Companion meeting summaries), and the app the scopes to read past meeting instances, cloud
// recordings and meeting summaries.
export const ZOOM_PROBLEM_KEY = 'zoomNotesProblem';
export const zoomConfigured = () => Boolean(process.env.ZOOM_ACCOUNT_ID && process.env.ZOOM_CLIENT_ID && process.env.ZOOM_CLIENT_SECRET);
const LOOK_BACK_MS = 48 * 3600e3;
const PER_RUN = 10;

/** The meeting id in a Zoom join link: https://us05web.zoom.us/j/81234567890?pwd=… is "81234567890". */
export function zoomMeetingId(link: string | null | undefined) {
  const m = link?.match(/^https:\/\/(?:[\w-]+\.)*zoom\.us\/(?:j|w|s)\/(\d{9,12})(?:[/?#]|$)/i);
  return m ? m[1] : null;
}

/** The spoken text of a WebVTT transcript (Zoom's TRANSCRIPT file): its cue lines, without numbers or timings. */
export function vttText(vtt: string) {
  return vtt
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^WEBVTT/.test(l) && !/^\d+$/.test(l) && !l.includes('-->'))
    .join('\n');
}

// A Zoom meeting UUID goes in a path double-encoded when it starts with "/" or holds "//" (Zoom's rule).
const uuidPath = (uuid: string) => (uuid.startsWith('/') || uuid.includes('//') ? encodeURIComponent(encodeURIComponent(uuid)) : encodeURIComponent(uuid));

let cached: { token: string; until: number } | null = null;
/** Server-to-Server OAuth: POST https://zoom.us/oauth/token?grant_type=account_credentials&account_id=…, Basic client id:secret. */
async function zoomToken() {
  if (cached && cached.until > Date.now()) return cached.token;
  const basic = Buffer.from(`${process.env.ZOOM_CLIENT_ID}:${process.env.ZOOM_CLIENT_SECRET}`).toString('base64');
  const res = await fetch(`https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${encodeURIComponent(process.env.ZOOM_ACCOUNT_ID ?? '')}`, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}` },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Zoom sign-in failed (HTTP ${res.status}): check ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET.`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 };
  return t.access_token;
}

async function zoom<T>(path: string): Promise<T | null> {
  const res = await fetch(`https://api.zoom.us/v2${path}`, { headers: { Authorization: `Bearer ${await zoomToken()}` }, cache: 'no-store' });
  if (res.status === 404) return null; // no such instance, or no recording / summary (yet)
  if (res.status === 400 || res.status === 401 || res.status === 403) throw new Error(`Zoom refused ${path.split('/')[1]} (HTTP ${res.status}): check the app's scopes. ${(await res.text()).slice(0, 200)}`);
  if (!res.ok) throw new Error(`Zoom ${path}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

/**
 * What was said in one class on Zoom: the meeting's occurrence that started within 2 hours of the
 * class (GET /past_meetings/{id}/instances), its cloud recording's TRANSCRIPT file (GET
 * /meetings/{uuid}/recordings, then the file's download_url), else its AI Companion summary (GET
 * /meetings/{uuid}/meeting_summary). null: no such occurrence, or nothing recorded (yet).
 */
async function zoomClassText(meetingId: string, at: Date): Promise<string | null> {
  const past = await zoom<{ meetings?: { uuid: string; start_time: string }[] }>(`/past_meetings/${meetingId}/instances`);
  const run = past?.meetings?.find((m) => Math.abs(new Date(m.start_time).getTime() - at.getTime()) < 2 * 3600e3);
  if (!run) return null;
  const rec = await zoom<{ recording_files?: { file_type?: string; status?: string; download_url?: string }[] }>(`/meetings/${uuidPath(run.uuid)}/recordings`);
  const file = rec?.recording_files?.find((f) => f.file_type === 'TRANSCRIPT' && f.status === 'completed' && f.download_url);
  if (file) {
    const res = await fetch(file.download_url!, { headers: { Authorization: `Bearer ${await zoomToken()}` }, cache: 'no-store' });
    if (res.ok) return vttText(await res.text());
  }
  const sum = await zoom<{ summary_overview?: string; summary_details?: { label?: string; summary?: string }[]; next_steps?: string[] }>(`/meetings/${uuidPath(run.uuid)}/meeting_summary`);
  if (!sum) return null;
  return [sum.summary_overview, ...(sum.summary_details ?? []).map((d) => `${d.label ?? ''}: ${d.summary ?? ''}`), ...(sum.next_steps ?? []).map((s) => `Next step: ${s}`)].filter(Boolean).join('\n');
}

/** Cron, hourly: reports for Zoom classes that ended in the last 2 days, from what Zoom recorded. */
export async function collectZoomNotes(now = new Date()) {
  if (!zoomConfigured()) return [];
  const classes = await prisma.class.findMany({
    where: {
      status: { in: ['SCHEDULED', 'COMPLETED'] },
      scheduledAt: { gte: new Date(now.getTime() - LOOK_BACK_MS), lte: new Date(now.getTime() - (CLASS_MINUTES + 5) * 60e3) },
      batch: { archivedAt: null, platform: 'zoom' },
    },
    select: { id: true, scheduledAt: true, meetLink: true, takenById: true, batch: { select: { teacherId: true, meetLink: true } } },
    orderBy: { scheduledAt: 'desc' },
  });
  const reported = new Set((await prisma.classTranscript.findMany({ where: { classId: { in: classes.map((c) => c.id) } }, select: { classId: true } })).map((t) => t.classId));
  const done: string[] = [];
  try {
    for (const c of classes.filter((x) => !reported.has(x.id)).slice(0, PER_RUN)) {
      const meetingId = zoomMeetingId(c.meetLink ?? c.batch.meetLink);
      if (!meetingId) continue;
      const text = scrub((await zoomClassText(meetingId, c.scheduledAt))?.slice(0, 20000) ?? '');
      if (text.length < 100) continue;
      const teacherId = c.takenById ?? c.batch.teacherId;
      const lines = [{ s: 'Notes', t: text }];
      await prisma.classTranscript.upsert({ where: { classId: c.id }, create: { classId: c.id, teacherId, lines }, update: { lines, teacherId, analysedAt: null } });
      await analyse(c.id, teacherId, lines, now);
      done.push(`${c.id}:zoom-notes`);
    }
  } catch (err) {
    // The same for every class (sign-in, scopes): say so on Class reports and stop until fixed.
    const message = err instanceof Error ? err.message : String(err);
    await prisma.appSetting.upsert({ where: { key: ZOOM_PROBLEM_KEY }, create: { key: ZOOM_PROBLEM_KEY, value: message.slice(0, 300) }, update: { value: message.slice(0, 300) } });
    return done;
  }
  await prisma.appSetting.deleteMany({ where: { key: ZOOM_PROBLEM_KEY } });
  return done;
}
