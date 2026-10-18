import { timingSafeEqual } from 'node:crypto';
import type { VideoInfo } from './youtube';

// The pure rules behind class recordings (lib/recordings.ts does the database and YouTube work).

export type RecordingStatus = 'CREATED' | 'LIVE' | 'RECORDED' | 'MISSING' | 'PRIVACY_WARNING';

/** How long after a class's end nobody streaming counts as a missing recording. */
export const GRACE_MS = 30 * 60e3;

/** A recording's status from what YouTube reports (undefined: YouTube has no such video). */
export function nextStatus(rec: { status: RecordingStatus; endsAt: Date }, info: VideoInfo | undefined, now = new Date()): RecordingStatus {
  const late = now.getTime() > rec.endsAt.getTime() + GRACE_MS;
  if (!info) return late ? 'MISSING' : rec.status;
  if (info.privacyStatus === 'public') return 'PRIVACY_WARNING';
  if (info.actualEndTime) return 'RECORDED';
  if (info.actualStartTime) return 'LIVE';
  return late ? 'MISSING' : 'CREATED';
}

type Viewer = { id: string; role: string };

/** Admin starts any class; a teacher only the classes of their own batches. */
export const canStart = (user: Viewer, cls: { teacherId: string }) =>
  user.role === 'ADMIN' || (user.role === 'TEACHER' && cls.teacherId === user.id);

/**
 * Admin, the teacher who taught it, and the batch's students (their account is also the parent's).
 * A teacher who took over the batch later doesn't see an earlier teacher's recordings.
 */
export const canView = (user: Viewer, rec: { teacherId: string; studentIds: string[] }) =>
  user.role === 'ADMIN' ||
  (user.role === 'TEACHER' && rec.teacherId === user.id) ||
  (user.role === 'STUDENT' && rec.studentIds.includes(user.id));

/** Only these statuses hand out the video id. */
export const playable = (status: RecordingStatus) => status === 'LIVE' || status === 'RECORDED' || status === 'PRIVACY_WARNING';

// A start that is in flight (videoId still null) for longer than this crashed; it may be retried.
const STALE_CLAIM_MS = 2 * 60e3;

/** What "Start class and recording" does given the class's current recording, if any. */
export function startDecision(
  existing: { status: RecordingStatus; videoId: string | null; checkedAt: Date | null; createdAt: Date } | null,
  now = new Date(),
): 'create' | 'reuse' | 'busy' | 'recorded' | 'recreate' {
  if (!existing) return 'create';
  if (existing.status === 'RECORDED') return 'recorded';
  if (existing.status === 'MISSING' || existing.status === 'PRIVACY_WARNING') return 'recreate';
  if (existing.videoId) return 'reuse';
  const since = (existing.checkedAt ?? existing.createdAt).getTime();
  return now.getTime() - since > STALE_CLAIM_MS ? 'recreate' : 'busy';
}

/** A cron request's Authorization header; an unset secret lets nothing through. */
export function cronAuthorized(header: string | null, secret = process.env.CRON_SECRET) {
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Class length the teacher asked for, in minutes: 60 by default, 5 to 480. */
export const clampMinutes = (m: unknown) => (typeof m === 'number' && Number.isFinite(m) ? Math.min(480, Math.max(5, Math.round(m))) : 60);

/** The YouTube title: an id and a date only, never a teacher's or student's name. */
export const youtubeTitle = (id: string, at: Date, timeZone = process.env.CLASS_TIMEZONE || 'Asia/Kolkata') =>
  `AlmaED ${id} ${at.toLocaleDateString('en-CA', { timeZone })}`;

/** Class and user ids are Prisma cuids. */
export const isCuid = (s: string) => /^c[a-z0-9]{20,32}$/.test(s);
