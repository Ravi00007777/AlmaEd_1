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
// calendar (not just calendar.events): each batch gets its own calendar on the AlmaEd account.
const SCOPES = 'openid email https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/gmail.send';
// A teacher or student connecting their own calendar only lets AlmaEd add its class events to it.
export const PERSONAL_SCOPES = 'openid email https://www.googleapis.com/auth/calendar.events';
const TOKEN_KEY = 'googleCalendarRefreshToken';
const EMAIL_KEY = 'googleCalendarEmail';
const API = 'https://www.googleapis.com/calendar/v3';

// ponytail: a rolling 30-day window and 60-minute events; widen the window or read the length
// from the sheet if people want the whole term in their calendar.
const WINDOW_DAYS = 30;
const CLASS_MINUTES = 60;

export const calendarConfigured = () => Boolean(CLIENT_ID && CLIENT_SECRET);
export const callbackUrl = (origin: string) => `${origin}/api/google-calendar/callback`;

export function authUrl(origin: string, state: string, scopes = SCOPES) {
  const q = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: callbackUrl(origin),
    response_type: 'code',
    scope: scopes,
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
/** A teacher or student connecting their own Google Calendar, so their classes go straight into it. */
export async function connectPersonal(code: string, origin: string, userId: string) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: callbackUrl(origin) });
  if (!t.refresh_token) throw new Error('Google did not return a refresh token. Try connecting again.');
  const email = t.id_token ? JSON.parse(Buffer.from(t.id_token.split('.')[1]!, 'base64url').toString()).email ?? '' : '';
  await prisma.googleConnection.upsert({
    where: { userId },
    create: { userId, email, refreshToken: t.refresh_token },
    update: { email, refreshToken: t.refresh_token },
  });
}

const personalCache = new Map<string, { value: string; until: number }>();
// null when the person never connected, or took the access back in their Google account (then the
// connection is dropped, and the dashboard offers to connect again).
async function personalToken(userId: string) {
  const hit = personalCache.get(userId);
  if (hit && hit.until > Date.now()) return hit.value;
  const row = await prisma.googleConnection.findUnique({ where: { userId } });
  if (!row) return null;
  try {
    const value = (await token({ refresh_token: row.refreshToken, grant_type: 'refresh_token' })).access_token;
    personalCache.set(userId, { value, until: Date.now() + 50 * 60e3 });
    return value;
  } catch (err) {
    if (/invalid_grant|revoked|expired/i.test(String(err))) {
      await prisma.googleConnection.delete({ where: { userId } }).catch(() => {});
      return null;
    }
    throw err;
  }
}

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
// The connection predates the full calendar permission: admin has to press Reconnect once.
export class CalendarReconnectError extends Error {}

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
    if (res.status === 403 && /insufficient(Permissions| authentication scopes)/i.test(detail)) throw new CalendarReconnectError();
    if (res.status === 403 && /usageLimits|rateLimitExceeded|usage limits/i.test(detail)) {
      const until = new Date(Date.now() + PAUSE_HOURS * 3600e3).toISOString();
      await prisma.appSetting.upsert({ where: { key: PAUSE_KEY }, create: { key: PAUSE_KEY, value: until }, update: { value: until } });
      throw new CalendarLimitError(until);
    }
    throw new Error(`Google Calendar ${method}: HTTP ${res.status} ${detail}`);
  }
  return res.status === 204 ? null : ((await res.json()) as { id: string; items?: AclRule[] });
}

type AclRule = { id: string; role: string; scope: { type: string; value?: string } };

const first = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const istWhen = (d: Date) =>
  `${d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' })}, ` +
  d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).toUpperCase();

/** Link that opens Google Calendar on "Add this calendar" for someone it is shared with. */
export const addCalendarUrl = (calendarId: string) =>
  `https://calendar.google.com/calendar/u/0?cid=${Buffer.from(calendarId).toString('base64').replace(/=+$/, '')}`;

// One event per class on the batch calendar, with the batch's emails as guests: Google puts an
// invitation straight into each guest's own calendar (no email - sendUpdates=none), and with the guest
// list hidden nobody sees anyone else's address.
function eventFor(
  cls: { scheduledAt: Date; topic: string | null; meetLink: string | null },
  batch: { meetLink: string },
  studentNames: string[],
  guests: string[],
) {
  const link = cls.meetLink ?? batch.meetLink;
  const start = cls.scheduledAt;
  const isTest = cls.topic?.startsWith('Test:') ?? false;
  const topic = cls.topic?.replace(/^Test:\s*/, '') || null;
  const who = studentNames.map(first).join(', ');
  const lines = [
    `${who ? `${who}’s` : 'AlmaED'} ${isTest ? 'test' : 'class'}: ${istWhen(start)} (IST)`,
    ...(topic ? [`Topic: ${topic}`] : []),
    `Google Meet: ${link}`,
    'Please join a few minutes early. For any questions, reply to the reminder email or contact +91 73630 88804.',
    'Warm regards,\nTeam AlmaED',
  ];
  return {
    summary: `AlmaED ${isTest ? 'Test' : 'Class'}${who ? ` · ${who}` : ''}${topic ? `: ${topic}` : ''}`,
    description: lines.join('\n\n'),
    location: link,
    start: { dateTime: start.toISOString(), timeZone: 'Asia/Kolkata' },
    end: { dateTime: new Date(start.getTime() + CLASS_MINUTES * 60e3).toISOString(), timeZone: 'Asia/Kolkata' },
    attendees: [...guests].sort().map((email) => ({ email })),
    guestsCanSeeOtherGuests: false,
    guestsCanInviteOthers: false,
    guestsCanModify: false,
    // A pop-up 30 minutes before in the AlmaED copy; each guest's copy follows their own settings.
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 30 }] },
  };
}

const hashOf = (event: unknown) => createHash('sha256').update(JSON.stringify(event)).digest('hex');
// CalendarEvent rows for events on a batch calendar have userId '' (one per class).
const BATCH_ROW = '';
// Rows with a real userId are events in that person's own Google Calendar (they connected it).

/**
 * Brings each batch's Google Calendar in line with its classes of the next WINDOW_DAYS days: makes
 * the calendar if needed, and adds, moves or removes events, inviting the batch's emails so classes
 * land in their calendars by themselves. Paced: at most `budget` Google calls per run (3 from the
 * cron, every 5 minutes), because Google blocks a new account that invites many outside guests at
 * once; removals first, then changes, then new classes, soonest first.
 */
// ignorePause: admin pressing the button tries Google right away; only the cron waits out a pause.
export async function syncCalendar({ budget = 20, batchId, ignorePause = false }: { budget?: number; batchId?: string; ignorePause?: boolean } = {}) {
  if (!calendarConfigured()) return { skipped: 'GOOGLE_CALENDAR_CLIENT_ID/SECRET not set' };
  const paused = (await prisma.appSetting.findUnique({ where: { key: PAUSE_KEY } }))?.value;
  if (!ignorePause && paused && new Date(paused) > new Date()) return { paused };
  const access = await accessToken();
  if (!access) return { skipped: 'not connected' };

  let calls = 0;
  const done = { removed: 0, updated: 0, added: 0, pending: 0 };
  const spend = () => (calls < budget ? (calls++, true) : false);
  const quiet = '?sendUpdates=none';

  const now = new Date();
  const batches = await prisma.batch.findMany({
    where: { archivedAt: null, ...(batchId ? { id: batchId } : {}) },
    select: {
      id: true,
      name: true,
      meetLink: true,
      googleCalendarId: true,
      teacherEmails: true,
      familyEmails: true,
      teacher: { select: { id: true, email: true, altEmails: true, isActive: true } },
      students: { select: { student: { select: { id: true, name: true, email: true, altEmails: true, isActive: true } } } },
      classes: {
        where: { status: 'SCHEDULED', scheduledAt: { gt: now, lte: new Date(now.getTime() + WINDOW_DAYS * 24 * 3600e3) } },
        orderBy: { scheduledAt: 'asc' },
        select: { id: true, scheduledAt: true, topic: true, meetLink: true },
      },
    },
  });

  for (const batch of batches) {
    const students = batch.students.map((s) => s.student);
    const studentNames = students.filter((s) => s.isActive).map((s) => s.name);
    let calendarId = batch.googleCalendarId;

    // 2. The batch's own calendar, made the first time it has classes.
    if (!calendarId) {
      if (batch.classes.length === 0) continue;
      if (!spend()) { done.pending += batch.classes.length; continue; }
      const made = await call(access, 'POST', '/calendars', { summary: `AlmaED · ${batch.name}`, timeZone: 'Asia/Kolkata', description: 'Class schedule from AlmaED. Updates automatically.' });
      calendarId = made!.id;
      await prisma.batch.update({ where: { id: batch.id }, data: { googleCalendarId: calendarId } });
    }
    const cal = `/calendars/${encodeURIComponent(calendarId)}`;

    // 3. One event per class on that calendar, the batch's emails invited.
    // No guests: the batch calendar is admin's own overview. People get classes in their own
    // calendars by connecting them (personal events below), which needs no invitations at all.
    const want = new Map(batch.classes.map((c) => {
      const event = eventFor(c, batch, studentNames, []);
      return [c.id, { event, hash: hashOf(event) }];
    }));
    const have = await prisma.calendarEvent.findMany({
      where: { userId: BATCH_ROW, classId: { in: (await prisma.class.findMany({ where: { batchId: batch.id }, select: { id: true } })).map((c) => c.id) } },
    });
    const haveBy = new Map(have.map((r) => [r.classId, r]));
    for (const row of have) {
      if (want.has(row.classId)) continue;
      if (!spend()) { done.pending++; continue; }
      await call(access, 'DELETE', `${cal}/events/${encodeURIComponent(row.eventId)}${quiet}`);
      await prisma.calendarEvent.delete({ where: { id: row.id } });
      done.removed++;
    }
    for (const [classId, w] of want) {
      const row = haveBy.get(classId);
      if (row && row.hash === w.hash) continue;
      if (!spend()) { done.pending++; continue; }
      const kept = row ? await call(access, 'PUT', `${cal}/events/${encodeURIComponent(row.eventId)}${quiet}`, w.event) : null;
      if (kept) {
        await prisma.calendarEvent.update({ where: { id: row!.id }, data: { hash: w.hash } });
        done.updated++;
        continue;
      }
      const made = await call(access, 'POST', `${cal}/events${quiet}`, w.event);
      if (!made) {
        // The calendar itself was deleted in Google: make a fresh one on the next run.
        await prisma.batch.update({ where: { id: batch.id }, data: { googleCalendarId: null } });
        await prisma.calendarEvent.deleteMany({ where: { userId: BATCH_ROW, classId: { in: [...haveBy.keys()] } } });
        done.pending++;
        break;
      }
      if (row) await prisma.calendarEvent.update({ where: { id: row.id }, data: { eventId: made.id, hash: w.hash } });
      else await prisma.calendarEvent.create({ data: { classId, userId: BATCH_ROW, eventId: made.id, hash: w.hash } });
      if (row) done.updated++; else done.added++;
    }
  }

  // 4. Each connected teacher's and student's own calendar gets every class of their batches,
  // written straight in with their own access: no invitations, so Google's limits never apply.
  for (const batch of batches) {
    const studentNames = batch.students.map((s) => s.student).filter((p) => p.isActive).map((p) => p.name);
    const people = [batch.teacher, ...batch.students.map((s) => s.student)].filter((p) => p.isActive);
    const allClassIds = (await prisma.class.findMany({ where: { batchId: batch.id }, select: { id: true } })).map((c) => c.id);
    const have = await prisma.calendarEvent.findMany({ where: { userId: { not: BATCH_ROW }, classId: { in: allClassIds } } });
    const connected = new Set(
      (await prisma.googleConnection.findMany({ where: { userId: { in: people.map((p) => p.id) } }, select: { userId: true } })).map((c) => c.userId),
    );
    const want = new Map<string, { classId: string; userId: string; event: ReturnType<typeof eventFor>; hash: string }>();
    for (const person of people) {
      if (!connected.has(person.id)) continue;
      for (const c of batch.classes) {
        const event = eventFor(c, batch, studentNames, []);
        want.set(`${c.id}:${person.id}`, { classId: c.id, userId: person.id, event, hash: hashOf(event) });
      }
    }
    const haveBy = new Map(have.map((r) => [`${r.classId}:${r.userId}`, r]));
    for (const row of have) {
      if (want.has(`${row.classId}:${row.userId}`)) continue;
      if (!spend()) { done.pending++; continue; }
      const access = await personalToken(row.userId);
      if (access) await call(access, 'DELETE', `/calendars/primary/events/${encodeURIComponent(row.eventId)}${quiet}`);
      await prisma.calendarEvent.delete({ where: { id: row.id } });
      done.removed++;
    }
    for (const [key, w] of want) {
      const row = haveBy.get(key);
      if (row && row.hash === w.hash) continue;
      if (!spend()) { done.pending++; continue; }
      const access = await personalToken(w.userId);
      if (!access) continue; // they took the access back: nothing to write to
      const kept = row ? await call(access, 'PUT', `/calendars/primary/events/${encodeURIComponent(row.eventId)}${quiet}`, w.event) : null;
      if (kept) {
        await prisma.calendarEvent.update({ where: { id: row!.id }, data: { hash: w.hash } });
        done.updated++;
        continue;
      }
      const made = await call(access, 'POST', `/calendars/primary/events${quiet}`, w.event);
      if (row) await prisma.calendarEvent.update({ where: { id: row.id }, data: { eventId: made!.id, hash: w.hash } });
      else await prisma.calendarEvent.create({ data: { classId: w.classId, userId: w.userId, eventId: made!.id, hash: w.hash } });
      if (row) done.updated++; else done.added++;
    }
  }

  // Google took every change: whatever pause there was is over.
  if (paused && done.pending === 0) await prisma.appSetting.delete({ where: { key: PAUSE_KEY } }).catch(() => {});
  return done;
}
