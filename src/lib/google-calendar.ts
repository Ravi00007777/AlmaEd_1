import { createHash } from 'node:crypto';
import { prisma } from '@/lib/prisma';

// The AlmaEd Google account admin connected once, used for two things: classes as Google Calendar
// invites (below), and site emails sent from its Gmail (sendGmail) instead of a bulk-mail service.
//
// Classes as Google Calendar invites:
// Each person gets their own event (the teacher; each student with their extra emails, e.g. a
// parent), so the invite never shows one side's email address to the other. No invite emails are
// sent (sendUpdates=none); Google reminds each person with their own calendar notification settings.
//
// Kept in sync by syncCalendar(), which the cron route runs every few minutes: it compares the
// classes of the next few weeks with the events already sent, so every way a class changes
// (added, moved, cancelled, synced from a sheet, batch removed) is covered in one place.
// Plain fetch against Google's REST endpoints; no SDK for four calls.

// The Google sign-in client works for this too (same Google Cloud project, one more redirect URI);
// GOOGLE_CALENDAR_* only exist to use a separate client.
const CLIENT_ID = process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
const CLIENT_SECRET = process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '';
const SCOPES = 'openid email https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/gmail.send';
const TOKEN_KEY = 'googleCalendarRefreshToken';
const EMAIL_KEY = 'googleCalendarEmail';
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

// ponytail: a rolling 30-day window and 60-minute events; widen the window or read the length
// from the sheet if people want the whole term in their calendar.
const WINDOW_DAYS = 30;
const CLASS_MINUTES = 60;

export const calendarConfigured = () => Boolean(CLIENT_ID && CLIENT_SECRET);
export const callbackUrl = (origin: string) => `${origin}/api/google-calendar/callback`;

export function authUrl(origin: string, state: string) {
  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: callbackUrl(origin),
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    prompt: 'consent', // always hand back a refresh token, even on a reconnect
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

async function token(params: Record<string, string>) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params }),
    cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Google token: ${data.error_description ?? data.error ?? res.status}`);
  return data as { access_token: string; refresh_token?: string; id_token?: string };
}

/** Finishes the connect flow: keeps the refresh token and which Google account it belongs to. */
export async function connect(code: string, origin: string) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: callbackUrl(origin) });
  if (!t.refresh_token) throw new Error('Google did not return a refresh token. Try connecting again.');
  // The id_token came straight from Google over TLS, so its payload can be read without verifying.
  const email = t.id_token ? JSON.parse(Buffer.from(t.id_token.split('.')[1]!, 'base64url').toString()).email : '';
  for (const [key, value] of [[TOKEN_KEY, t.refresh_token], [EMAIL_KEY, email ?? '']] as const) {
    await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
}

export async function connectedEmail() {
  const [tokenRow, emailRow] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: TOKEN_KEY } }),
    prisma.appSetting.findUnique({ where: { key: EMAIL_KEY } }),
  ]);
  return tokenRow ? emailRow?.value || 'connected' : null;
}

// An access token lasts an hour; reused for 50 minutes so a batch of emails costs one refresh.
let cached: { value: string; until: number } | null = null;
async function accessToken() {
  if (cached && cached.until > Date.now()) return cached.value;
  const row = await prisma.appSetting.findUnique({ where: { key: TOKEN_KEY } });
  if (!row) return null;
  const value = (await token({ refresh_token: row.value, grant_type: 'refresh_token' })).access_token;
  cached = { value, until: Date.now() + 50 * 60e3 };
  return value;
}

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

/**
 * Sends one email from the connected AlmaEd Gmail. Returns false when no Google account is
 * connected (the caller falls back to Resend); throws if Gmail refused it.
 */
export async function sendGmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!calendarConfigured()) return false;
  const access = await accessToken();
  if (!access) return false;
  const from = (await prisma.appSetting.findUnique({ where: { key: EMAIL_KEY } }))?.value;
  const mime = [
    ...(from ? [`From: AlmaEd <${from}>`] : []),
    `To: ${to}`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(html),
  ].join('\r\n');
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: Buffer.from(mime, 'utf8').toString('base64url') }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Gmail send: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return true;
}

// Google limits how many events with outside guests one account may create or change; a new or
// personal Gmail account hits it sooner. Past that it answers 403 "usageLimits"/"rateLimitExceeded"
// for hours, and retrying every few minutes only keeps it blocked, so calendar work pauses instead.
const PAUSE_KEY = 'googleCalendarPausedUntil';
const PAUSE_HOURS = 6;
export class CalendarLimitError extends Error {}

async function call(access: string, method: string, path: string, body?: unknown) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  if (res.status === 404 || res.status === 410) return null; // already gone on Google's side
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    if (res.status === 403 && /usageLimits|rateLimitExceeded|usage limits/i.test(detail)) {
      const until = new Date(Date.now() + PAUSE_HOURS * 3600e3).toISOString();
      await prisma.appSetting.upsert({ where: { key: PAUSE_KEY }, create: { key: PAUSE_KEY, value: until }, update: { value: until } });
      throw new CalendarLimitError(until);
    }
    throw new Error(`Google Calendar ${method}: HTTP ${res.status} ${detail}`);
  }
  return res.status === 204 ? null : ((await res.json()) as { id: string });
}

type Person = { id: string; email: string; altEmails: string[] };

type Reader = { isTeacher: boolean; name: string; studentNames: string[] };
const first = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const istWhen = (d: Date) =>
  `${d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' })}, ` +
  d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).toUpperCase();

// The invite Google emails each person is written in Team AlmaED's own voice, for that reader.
function eventFor(
  cls: { scheduledAt: Date; topic: string | null; meetLink: string | null },
  batch: { name: string; meetLink: string },
  person: Person,
  reader: Reader,
) {
  const link = cls.meetLink ?? batch.meetLink;
  const start = cls.scheduledAt;
  const end = new Date(start.getTime() + CLASS_MINUTES * 60e3);
  const emails = [...new Set([person.email, ...person.altEmails].map((e) => e.trim().toLowerCase()).filter(Boolean))].sort();
  const isTest = cls.topic?.startsWith('Test:') ?? false;
  const topic = cls.topic?.replace(/^Test:\s*/, '') || null;
  const what = isTest ? 'test' : 'class';
  const who = reader.isTeacher ? reader.studentNames.map(first).join(', ') : first(reader.name);
  const lines = reader.isTeacher
    ? [
        `Dear ${first(reader.name)},`,
        'Greetings of the day! 🌸',
        `This is your ${what}${who ? ` with ${who}` : ''} on ${istWhen(start)} (IST).`,
        ...(topic ? [`Topic: ${topic}`] : []),
        `Google Meet: ${link}`,
        'Thank you for your time and guidance! 📚✨',
      ]
    : [
        'Dear Sir/Ma’am,',
        'Greetings of the day! 🌸',
        `This is ${who}’s ${what} on ${istWhen(start)} (IST).`,
        ...(topic ? [`Topic: ${topic}`] : []),
        `Google Meet: ${link}`,
        isTest ? `Please make sure ${who} joins on time with a pen and paper. All the best! 🍀` : `Looking forward to seeing ${who} in the session! 📚✨`,
      ];
  return {
    summary: `AlmaED ${isTest ? 'Test' : 'Class'} · ${who || batch.name}${topic ? `: ${topic}` : ''}`,
    description: [...lines, '', 'Regards,', 'Team AlmaED'].join('\n\n').replace(/\n\n\n\n/g, '\n\n'),
    location: link,
    start: { dateTime: start.toISOString(), timeZone: 'Asia/Kolkata' },
    end: { dateTime: end.toISOString(), timeZone: 'Asia/Kolkata' },
    attendees: emails.map((email) => ({ email })),
    guestsCanSeeOtherGuests: false,
    guestsCanInviteOthers: false,
    guestsCanModify: false,
    // Pop-up 30 minutes before and an email 3 hours before, in the organizer's copy; each guest's
    // own copy follows their calendar's default notifications (Google does not let the sender set them).
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 30 }, { method: 'email', minutes: 180 }] },
  };
}

const hashOf = (event: unknown) => createHash('sha256').update(JSON.stringify(event)).digest('hex');

/**
 * Brings the connected calendar in line with the classes of the next WINDOW_DAYS days. At most
 * `budget` Google calls per run, so a first sync of a whole schedule spreads over a few runs
 * instead of timing out; cancellations go first, then changes, then new classes, soonest first.
 */
// ignorePause: admin pressing the button tries Google right away; only the cron waits out a pause.
export async function syncCalendar({ budget = 10, batchId, ignorePause = false }: { budget?: number; batchId?: string; ignorePause?: boolean } = {}) {
  if (!calendarConfigured()) return { skipped: 'GOOGLE_CALENDAR_CLIENT_ID/SECRET not set' };
  const paused = (await prisma.appSetting.findUnique({ where: { key: PAUSE_KEY } }))?.value;
  if (!ignorePause && paused && new Date(paused) > new Date()) return { paused };
  const access = await accessToken();
  if (!access) return { skipped: 'not connected' };

  const now = new Date();
  const classes = await prisma.class.findMany({
    where: {
      status: 'SCHEDULED',
      scheduledAt: { gt: now, lte: new Date(now.getTime() + WINDOW_DAYS * 24 * 3600e3) },
      batch: { archivedAt: null },
      ...(batchId ? { batchId } : {}),
    },
    orderBy: { scheduledAt: 'asc' },
    include: {
      batch: {
        select: {
          name: true,
          meetLink: true,
          teacher: { select: { id: true, name: true, email: true, altEmails: true, isActive: true } },
          students: { select: { student: { select: { id: true, name: true, email: true, altEmails: true, isActive: true } } } },
        },
      },
    },
  });

  const want = new Map<string, { classId: string; userId: string; event: ReturnType<typeof eventFor>; hash: string }>();
  for (const cls of classes) {
    const students = cls.batch.students.map((s) => s.student).filter((p) => p.isActive);
    const people = [cls.batch.teacher, ...students].filter((p) => p.isActive);
    for (const person of people) {
      const isTeacher = person.id === cls.batch.teacher.id;
      const event = eventFor(cls, cls.batch, person, { isTeacher, name: person.name, studentNames: students.map((s) => s.name) });
      want.set(`${cls.id}:${person.id}`, { classId: cls.id, userId: person.id, event, hash: hashOf(event) });
    }
  }
  // For one batch, only its own events are touched; the cron's full run tidies everything else.
  const have = batchId
    ? await prisma.calendarEvent.findMany({
        where: { classId: { in: (await prisma.class.findMany({ where: { batchId }, select: { id: true } })).map((c) => c.id) } },
      })
    : await prisma.calendarEvent.findMany();
  const haveKey = new Map(have.map((row) => [`${row.classId}:${row.userId}`, row]));

  let calls = 0;
  const done = { removed: 0, updated: 0, added: 0, pending: 0 };
  const spend = () => (calls < budget ? (calls++, true) : false);
  // Silent on purpose: the only email anyone gets about a class is the reminder 3 hours before it
  // (cron route). Events still appear in, and stay correct in, each person's calendar.
  const notify = '?sendUpdates=none';

  for (const row of have) {
    if (want.has(`${row.classId}:${row.userId}`)) continue;
    if (!spend()) { done.pending++; continue; }
    await call(access, 'DELETE', `/${encodeURIComponent(row.eventId)}${notify}`);
    await prisma.calendarEvent.delete({ where: { id: row.id } });
    done.removed++;
  }
  for (const [key, w] of want) {
    const row = haveKey.get(key);
    if (!row || row.hash === w.hash) continue;
    if (!spend()) { done.pending++; continue; }
    const kept = await call(access, 'PUT', `/${encodeURIComponent(row.eventId)}${notify}`, w.event);
    if (kept) {
      await prisma.calendarEvent.update({ where: { id: row.id }, data: { hash: w.hash } });
    } else {
      // Deleted by hand in the calendar: send it again.
      const made = await call(access, 'POST', notify, w.event);
      await prisma.calendarEvent.update({ where: { id: row.id }, data: { eventId: made!.id, hash: w.hash } });
    }
    done.updated++;
  }
  for (const [key, w] of want) {
    if (haveKey.has(key)) continue;
    if (!spend()) { done.pending++; continue; }
    const made = await call(access, 'POST', notify, w.event);
    await prisma.calendarEvent.create({ data: { classId: w.classId, userId: w.userId, eventId: made!.id, hash: w.hash } });
    done.added++;
  }
  // Google took every change: whatever pause there was is over.
  if (paused && done.pending === 0) await prisma.appSetting.delete({ where: { key: PAUSE_KEY } }).catch(() => {});
  return done;
}
