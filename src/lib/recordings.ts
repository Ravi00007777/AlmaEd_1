import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { seal, sealKeySet, unseal } from '@/lib/token-seal';
import { YOUTUBE_SCOPE, YouTubeError, createBoundBroadcast, youtubeClient, type StreamInfo } from '@/lib/youtube';
import {
  canStart,
  canView,
  clampMinutes,
  nextStatus,
  playable,
  startDecision,
  youtubeTitle,
  type RecordingStatus,
} from '@/lib/recording-status';

// Class recordings: the teacher clicks "Start class and recording", the site makes an unlisted
// YouTube broadcast bound to that teacher's reusable stream, OBS streams into it, and YouTube
// keeps the video. The AlmaEd channel is connected once by admin (Recordings page); its refresh
// token is kept encrypted in AppSetting like the calendar one, never logged or sent to a browser.

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID ?? '';
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET ?? '';
const TOKEN_KEY = 'youtubeRefreshToken';
const CHANNEL_KEY = 'youtubeChannelTitle';

export const youtubeConfigured = () => Boolean(CLIENT_ID && CLIENT_SECRET && sealKeySet());
export const youtubeCallbackUrl = (origin: string) => `${origin}/api/admin/youtube/callback`;

export function youtubeAuthUrl(origin: string, state: string) {
  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: youtubeCallbackUrl(origin),
    response_type: 'code',
    scope: YOUTUBE_SCOPE,
    access_type: 'offline',
    prompt: 'consent', // always a fresh refresh token, also on a reconnect
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function storedRefreshToken() {
  const row = await prisma.appSetting.findUnique({ where: { key: TOKEN_KEY } });
  return row ? unseal(row.value) : null;
}

let client = youtubeClient(storedRefreshToken, CLIENT_ID, CLIENT_SECRET);
export const yt = () => client;

/** Finishes the connect flow; returns the channel's name so admin can see it is the AlmaEd one. */
export async function connectYouTube(code: string, origin: string) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: youtubeCallbackUrl(origin),
    }),
    cache: 'no-store',
  });
  const t = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Google token: ${t.error_description ?? t.error ?? res.status}`);
  if (!String(t.scope ?? '').split(' ').includes(YOUTUBE_SCOPE)) throw new Error('YouTube access was not allowed on Google’s screen.');
  if (!t.refresh_token) throw new Error('Google did not return a refresh token. Try connecting again.');

  const fresh = youtubeClient(async () => t.refresh_token, CLIENT_ID, CLIENT_SECRET);
  const title = (await fresh.channelTitle()) ?? '';
  if (!title) throw new Error('That Google account has no YouTube channel. Pick the AlmaEd channel when connecting.');
  for (const [key, value] of [[TOKEN_KEY, seal(t.refresh_token)], [CHANNEL_KEY, title]] as const) {
    await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
  client = fresh;
  return title;
}

/** The connected channel's name as saved at connect time, or null. */
export async function youtubeChannel() {
  const [token, title] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: TOKEN_KEY } }),
    prisma.appSetting.findUnique({ where: { key: CHANNEL_KEY } }),
  ]);
  return token ? title?.value || 'connected' : null;
}

export class RecordingError extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

const isUniqueError = (err: unknown) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

/** The teacher's stream settings for OBS, making the stream on first use. */
export async function ensureStream(teacherId: string): Promise<StreamInfo> {
  const row = await prisma.teacherStream.findUnique({ where: { teacherId } });
  if (row) {
    const existing = await yt().getStream(row.streamId);
    if (existing) return existing;
  }
  // No teacher name: the stream title is visible on the channel.
  const made = await yt().createStream(`AlmaED stream ${teacherId}`);
  try {
    await prisma.teacherStream.upsert({ where: { teacherId }, create: { teacherId, streamId: made.id }, update: { streamId: made.id } });
  } catch (err) {
    await yt().deleteStream(made.id).catch(() => {});
    throw err;
  }
  return made;
}

/** A new stream key for a teacher (theirs leaked): broadcasts not streamed yet move to it. */
export async function rotateStream(teacherId: string) {
  const old = await prisma.teacherStream.findUnique({ where: { teacherId } });
  const made = await yt().createStream(`AlmaED stream ${teacherId}`);
  await prisma.teacherStream.upsert({ where: { teacherId }, create: { teacherId, streamId: made.id }, update: { streamId: made.id } });
  const pending = await prisma.classRecording.findMany({ where: { teacherId, status: 'CREATED', videoId: { not: null } } });
  for (const r of pending) await yt().bindBroadcast(r.videoId!, made.id).catch((err) => console.error('[recordings] rebind:', err.message));
  if (old) await yt().deleteStream(old.streamId).catch((err) => console.error('[recordings] old stream delete:', err.message));
}

type User = { id: string; role: string };
export type RecordingView = { status: RecordingStatus | null; videoId: string | null };

/**
 * "Start class and recording" (or a teacher's "Test my setup" when `test`). Safe to click twice:
 * a recording already made is handed back, and one being made answers 409.
 */
export async function startRecording(
  user: User,
  input: {
    classId?: string;
    test?: boolean;
    minutes?: unknown;
    consentConfirmed?: boolean;
    // The AlmaEd recorder records it (startAutoRecordings): the class gets its own stream, and the
    // consent is the batch's (admin confirmed it when turning automatic recording on).
    bot?: { consentAt: Date };
  },
): Promise<RecordingView> {
  const now = new Date();
  const minutes = input.test ? 15 : clampMinutes(input.minutes);

  if (input.test) {
    if (user.role !== 'TEACHER') throw new RecordingError(403, 'Only teachers can test their setup.');
    // ponytail: two test clicks within the same instant can still make two test broadcasts; they
    // are short, unlisted and marked test, so a claim like the class one isn't worth it here.
    const recent = await prisma.classRecording.findFirst({
      where: { teacherId: user.id, isTest: true, status: { in: ['CREATED', 'LIVE'] }, videoId: { not: null }, endsAt: { gt: now } },
      orderBy: { createdAt: 'desc' },
    });
    if (recent) return { status: recent.status, videoId: playable(recent.status) ? recent.videoId : null };
    const videoId = await createBoundBroadcast(yt(), {
      title: youtubeTitle('test', now),
      scheduledStartTime: now,
      streamId: (await ensureStream(user.id)).id,
    });
    await prisma.classRecording
      .create({ data: { teacherId: user.id, videoId, title: youtubeTitle('test', now), scheduledAt: now, endsAt: new Date(now.getTime() + minutes * 60e3), isTest: true, checkedAt: now } })
      .catch(async (err) => {
        await yt().deleteBroadcast(videoId).catch(() => {});
        throw err;
      });
    return { status: 'CREATED', videoId: null };
  }

  const classId = input.classId ?? '';
  const cls = await prisma.class.findUnique({
    where: { id: classId },
    include: { batch: { select: { teacherId: true, archivedAt: true } }, recording: true },
  });
  if (!cls || cls.batch.archivedAt || cls.status === 'CANCELLED' || cls.status === 'REMOVED') throw new RecordingError(404, 'Class not found.');
  if (!canStart(user, { teacherId: cls.batch.teacherId })) throw new RecordingError(403, 'This is not your class.');
  const consentAt = input.bot?.consentAt ?? (input.consentConfirmed ? now : cls.recording?.consentConfirmedAt);
  if (!consentAt) throw new RecordingError(400, 'Confirm that the student or parent was told this class is recorded.');

  const prev = cls.recording;
  const decision = startDecision(prev, now);
  if (decision === 'reuse') return { status: prev!.status, videoId: playable(prev!.status) ? prev!.videoId : null };
  if (decision === 'busy') throw new RecordingError(409, 'The recording is already being started. Wait a few seconds.');
  if (decision === 'recorded') throw new RecordingError(409, 'This class is already recorded.');

  const teacherId = cls.batch.teacherId;
  const title = youtubeTitle(cls.id, cls.scheduledAt);
  const startsAt = cls.scheduledAt.getTime() > now.getTime() ? cls.scheduledAt : now;
  const fields = {
    teacherId,
    title,
    scheduledAt: cls.scheduledAt,
    endsAt: new Date(startsAt.getTime() + minutes * 60e3),
    consentConfirmedAt: consentAt,
    status: 'CREATED' as const,
    videoId: null,
    checkedAt: now, // claim time while videoId is null
  };

  // Claim the class first, so a double click or a second tab can't make a second broadcast.
  if (decision === 'create') {
    try {
      await prisma.classRecording.create({ data: { classId: cls.id, ...fields } });
    } catch (err) {
      if (isUniqueError(err)) throw new RecordingError(409, 'The recording is already being started. Wait a few seconds.');
      throw err;
    }
  } else {
    const { count } = await prisma.classRecording.updateMany({ where: { id: prev!.id, status: prev!.status, checkedAt: prev!.checkedAt }, data: fields });
    if (count === 0) throw new RecordingError(409, 'The recording is already being started. Wait a few seconds.');
  }
  const undoClaim = () =>
    decision === 'create'
      ? prisma.classRecording.delete({ where: { classId: cls.id } })
      : prisma.classRecording.update({ where: { id: prev!.id }, data: { status: prev!.status, videoId: prev!.videoId, checkedAt: prev!.checkedAt } });

  let videoId: string;
  let botStreamId: string | null = null;
  try {
    // Several classes can be recorded at once, so each recorder class has its own stream.
    if (input.bot) botStreamId = (await yt().createStream(`AlmaED class ${cls.id}`)).id;
    const stream = botStreamId ? null : await prisma.teacherStream.findUnique({ where: { teacherId } });
    videoId = await createBoundBroadcast(yt(), {
      title,
      scheduledStartTime: cls.scheduledAt,
      streamId: botStreamId ?? stream?.streamId ?? (await ensureStream(teacherId)).id,
    });
  } catch (err) {
    if (botStreamId) await yt().deleteStream(botStreamId).catch(() => {});
    await undoClaim().catch(() => {});
    throw err;
  }
  try {
    await prisma.classRecording.update({ where: { classId: cls.id }, data: { videoId, botStreamId, botClaimedAt: null, checkedAt: now } });
  } catch (err) {
    await yt().deleteBroadcast(videoId).catch(() => {});
    if (botStreamId) await yt().deleteStream(botStreamId).catch(() => {});
    await undoClaim().catch(() => {});
    throw err;
  }
  return { status: 'CREATED', videoId: null };
}

type Row = { id: string; videoId: string | null; status: RecordingStatus; endsAt: Date; isTest: boolean; botStreamId?: string | null };

/** Asks YouTube about these recordings and saves their new statuses; returns the ones that changed. */
export async function refreshRecordings(rows: Row[], now = new Date()) {
  const ids = rows.flatMap((r) => (r.videoId ? [r.videoId] : []));
  const info = ids.length ? await yt().getVideoInfo(ids) : new Map();
  const changed: (Row & { next: RecordingStatus })[] = [];
  for (const r of rows) {
    // No video id: a start crashed half-way; once the class is long over, there is no recording.
    const next = r.videoId ? nextStatus(r, info.get(r.videoId), now) : nextStatus(r, undefined, now);
    // A recorder class's own stream is not needed once the class is recorded or missing.
    const done = next === 'RECORDED' || next === 'MISSING';
    if (done && r.botStreamId) await yt().deleteStream(r.botStreamId).catch((err) => console.error('[recordings] stream delete:', err.message));
    await prisma.classRecording.update({
      where: { id: r.id },
      data: { status: next, checkedAt: now, ...(done && r.botStreamId ? { botStreamId: null } : {}) },
    });
    if (next !== r.status) changed.push({ ...r, next });
  }
  return changed;
}

/**
 * The recording of a class for someone allowed to watch it (or their latest test, classId
 * "test"). A class still being streamed is re-checked with YouTube at most once a minute, so the
 * player doesn't wait for the cron.
 */
export async function recordingFor(user: User, classId: string): Promise<RecordingView> {
  let rec;
  if (classId === 'test') {
    if (user.role !== 'TEACHER') throw new RecordingError(404, 'Not found.');
    rec = await prisma.classRecording.findFirst({ where: { teacherId: user.id, isTest: true }, orderBy: { createdAt: 'desc' } });
    if (!rec) return { status: null, videoId: null };
  } else {
    const cls = await prisma.class.findUnique({
      where: { id: classId },
      select: { batch: { select: { teacherId: true, students: { select: { studentId: true } } } }, recording: true },
    });
    if (!cls) throw new RecordingError(404, 'Not found.');
    rec = cls.recording;
    const teacherId = rec?.teacherId ?? cls.batch.teacherId;
    if (!canView(user, { teacherId, studentIds: cls.batch.students.map((s) => s.studentId) })) throw new RecordingError(404, 'Not found.');
    if (!rec) return { status: null, videoId: null };
  }

  if ((rec.status === 'CREATED' || rec.status === 'LIVE') && rec.videoId && Date.now() - (rec.checkedAt?.getTime() ?? 0) > 60e3) {
    try {
      const [changed] = await refreshRecordings([rec]);
      if (changed) rec = { ...rec, status: changed.next };
    } catch (err) {
      console.error('[recordings] refresh:', err instanceof YouTubeError ? err.reason : err);
    }
  }
  return { status: rec.status, videoId: playable(rec.status) ? rec.videoId : null };
}

/** Posts to ALERT_WEBHOOK_URL (Slack reads `text`, Discord `content`); never throws. */
export async function sendAlert(message: string) {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;
  await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: message, content: message }),
    signal: AbortSignal.timeout(10_000),
  }).catch((err) => console.error('[recordings] alert webhook:', err.message));
}

const SYSTEM: User = { id: 'system', role: 'ADMIN' };

/**
 * The AlmaEd recorder asks this every minute. Classes of batches with automatic recording that
 * start within 10 minutes get their YouTube broadcast (and stream) now; then every such class not
 * yet taken by the recorder is handed over (at most `slots`, the recorder's free places), with its
 * Meet link and the stream URL (which holds the key: never log it). A class is handed over once; a
 * recorder that crashes leaves it Missing. A class still not taken at its start time alerts admin once.
 */
export async function recorderJobs(now = new Date(), slots = Infinity) {
  const soon = new Date(now.getTime() + 10 * 60e3);
  const classes = await prisma.class.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gte: new Date(now.getTime() - 20 * 60e3), lte: soon },
      batch: { archivedAt: null, autoRecordAt: { not: null } },
      recording: null,
    },
    select: { id: true, batch: { select: { autoRecordAt: true } } },
  });
  for (const cls of classes) {
    await startRecording(SYSTEM, { classId: cls.id, bot: { consentAt: cls.batch.autoRecordAt! } }).catch((err) =>
      console.error('[recordings] auto start:', err instanceof YouTubeError ? err.reason : err instanceof Error ? err.message : err),
    );
  }

  const ready = await prisma.classRecording.findMany({
    where: { botStreamId: { not: null }, botClaimedAt: null, status: 'CREATED', videoId: { not: null }, scheduledAt: { lte: soon }, endsAt: { gt: now } },
    include: { class: { select: { meetLink: true, batch: { select: { meetLink: true } } } } },
    orderBy: { scheduledAt: 'asc' },
  });
  const jobs = [];
  for (const r of ready) {
    if (jobs.length >= slots) break;
    const { count } = await prisma.classRecording.updateMany({ where: { id: r.id, botClaimedAt: null }, data: { botClaimedAt: now } });
    if (!count) continue;
    const stream = await yt().getStream(r.botStreamId!).catch(() => null);
    if (!stream?.key || !stream.server) {
      await prisma.classRecording.update({ where: { id: r.id }, data: { botClaimedAt: null } });
      continue;
    }
    jobs.push({
      id: r.id,
      meetUrl: r.class?.meetLink ?? r.class?.batch.meetLink ?? '',
      rtmpUrl: `${stream.server}/${stream.key}`,
      startsAt: r.scheduledAt.toISOString(),
      endsAt: r.endsAt.toISOString(),
    });
  }

  // Started and the recorder had no room (or no stream): tell admin once. It can still take it later.
  const late = await prisma.classRecording.findMany({
    where: { botStreamId: { not: null }, botClaimedAt: null, botAlertedAt: null, status: 'CREATED', scheduledAt: { lte: now }, endsAt: { gt: now } },
    select: { id: true, title: true },
  });
  const titles = [];
  for (const r of late) {
    const { count } = await prisma.classRecording.updateMany({ where: { id: r.id, botAlertedAt: null }, data: { botAlertedAt: now } });
    if (count) titles.push(r.title);
  }
  if (titles.length) await sendAlert(`AlmaED recorder has not taken these classes (no free place):\n${titles.join('\n')}`);
  return jobs;
}

/**
 * Classes of automatic-recording batches that never got a broadcast (YouTube failed, or the recorder
 * stopped asking) by the time recorderJobs() gives up on them: saved as Missing, so each alerts once.
 * Run by the recordings cron, which doesn't depend on the recorder being up. Returns their titles.
 */
export async function markUnstartedAutoClasses(now = new Date()) {
  const classes = await prisma.class.findMany({
    where: {
      status: { in: ['SCHEDULED', 'COMPLETED'] },
      scheduledAt: { gte: new Date(now.getTime() - 24 * 3600e3), lt: new Date(now.getTime() - 20 * 60e3) },
      batch: { archivedAt: null, autoRecordAt: { not: null } },
      recording: null,
    },
    select: { id: true, scheduledAt: true, batch: { select: { teacherId: true, autoRecordAt: true } } },
  });
  const titles = [];
  for (const cls of classes) {
    // Classes from before admin turned automatic recording on were never the recorder's.
    if (cls.scheduledAt < cls.batch.autoRecordAt!) continue;
    const title = youtubeTitle(cls.id, cls.scheduledAt);
    try {
      await prisma.classRecording.create({
        data: {
          classId: cls.id,
          teacherId: cls.batch.teacherId,
          title,
          scheduledAt: cls.scheduledAt,
          endsAt: new Date(cls.scheduledAt.getTime() + clampMinutes(undefined) * 60e3),
          status: 'MISSING',
          consentConfirmedAt: cls.batch.autoRecordAt,
          checkedAt: now,
        },
      });
      titles.push(title);
    } catch (err) {
      if (!isUniqueError(err)) throw err; // started just now after all
    }
  }
  return titles;
}
