import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { MAIN, MAIN_WINDOW_DAYS, WINDOW_DAYS, missingEvents, plan, type Have, type Op, type Want } from '@/lib/calendar-plan';
import { adoptable } from '@/lib/google-import';
import { CLASS_MINUTES, classEnded } from '@/lib/class-status';
import { seal, sealKeySet, unseal } from '@/lib/token-seal';
import type { InviteMethod } from '@/lib/ics';
import { PLATFORMS, platformOf } from '@/lib/platform';

// Two kinds of Google connection:
// - The AlmaEd Google account admin connected once: each batch's own calendar on it (admin's
//   overview of the classes, no guests), and site emails sent from its Gmail (sendGmail).
// - A teacher's or student's own Google account, connected from their dashboard: AlmaEd makes an
//   "AlmaED classes" calendar in it and writes their classes there. The scope (calendar.app.created)
//   only reaches calendars AlmaEd made, never the rest of their calendar.
// - An admin's calendar account, typed in on Admin → Calendar: the same kind of connection, but its
//   "AlmaED classes" calendar gets every batch's classes, and its own events (read-only scope) show
//   on the admin calendar beside them. Changes go both ways there: moving or deleting a class's
//   event in that calendar moves or cancels the class in AlmaEd (calendarChanges, watchCalendar;
//   applied by lib/google-pull.ts). Since 2026-11-30 that is the account's main calendar (MAIN in
//   calendar-plan.ts), where its classes already were: those events are the classes' own.
//
// Kept in sync by syncCalendar(), which the cron route runs every 15 minutes: it compares the
// classes of the next few weeks with the events already sent, so every way a class changes
// (added, moved, cancelled, removed, ended, synced from a sheet, batch removed) is covered in one
// place. Plain fetch against Google's REST endpoints; no SDK for a handful of calls.

// The Google sign-in client works for this too (same Google Cloud project, one more redirect URI);
// GOOGLE_CALENDAR_* only exist to use a separate client.
const CLIENT_ID = process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
const CLIENT_SECRET = process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '';
// calendar (not just calendar.events): each batch gets its own calendar on the AlmaEd account.
const SCOPES = 'openid email https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/gmail.send';
// A teacher or student only lets AlmaEd manage the calendar it makes in their account.
const APP_CREATED = 'https://www.googleapis.com/auth/calendar.app.created';
export const PERSONAL_SCOPES = `openid email ${APP_CREATED}`;
// An admin's calendar account lets AlmaEd read and change the events of its main calendar, where the
// classes are kept. Events only: it can't delete or clear a calendar.
export const EVENTS = 'https://www.googleapis.com/auth/calendar.events';
// And read Google Docs: the "Notes by Gemini" Meet attaches to a class's event (gemini-notes.ts).
export const DOCS_READ = 'https://www.googleapis.com/auth/documents.readonly';
export class GeminiNotesError extends Error {}
const TOKEN_KEY = 'googleCalendarRefreshToken';
const EMAIL_KEY = 'googleCalendarEmail';
const API = 'https://www.googleapis.com/calendar/v3';

// Classes go into calendars WINDOW_DAYS ahead (calendar-plan.ts).
// How far back finished classes still get relabelled "Ended" (older ones are left as they are).
const ENDED_DAYS = 2;

export const calendarConfigured = () => Boolean(CLIENT_ID && CLIENT_SECRET);
// Personal connections also need the key their tokens are encrypted with.
export const personalCalendarConfigured = () => calendarConfigured() && sealKeySet();
export const callbackUrl = (origin: string) => `${origin}/api/google-calendar/callback`;

// loginHint: the email admin typed, so Google opens on that account.
export function authUrl(origin: string, state: string, scopes = SCOPES, loginHint?: string) {
  const q = new URLSearchParams({
    ...(loginHint && { login_hint: loginHint }),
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
  return data as { access_token: string; refresh_token?: string; id_token?: string; scope?: string };
}

// The id_token came straight from Google over TLS, so its payload can be read without verifying.
const emailOf = (idToken?: string): string =>
  idToken ? JSON.parse(Buffer.from(idToken.split('.')[1]!, 'base64url').toString()).email ?? '' : '';

/** Finishes the connect flow: keeps the refresh token and which Google account it belongs to. */
export async function connect(code: string, origin: string) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: callbackUrl(origin) });
  if (!t.refresh_token) throw new Error('Google did not return a refresh token. Try connecting again.');
  for (const [key, value] of [[TOKEN_KEY, t.refresh_token], [EMAIL_KEY, emailOf(t.id_token)]] as const) {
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

/** They unticked the calendar box on Google's consent screen, so there is nothing to write with. */
export class CalendarScopeError extends Error {}
/** They picked another Google account than the email typed in. */
export class WrongAccountError extends Error {}

/**
 * A teacher or student connecting their own Google account: makes the "AlmaED classes" calendar
 * in it and keeps the (encrypted) refresh token. Connecting again replaces the old connection.
 * expectEmail: the account admin typed in. Google's sign-in is the proof they own it (password, 2FA),
 * so no code is emailed; picking a different account there connects nothing.
 */
// main: an admin's account, synced in its main calendar (MAIN); no calendar is made.
export async function connectPersonal(code: string, origin: string, userId: string, expectEmail?: string, main = false) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: callbackUrl(origin) });
  // Not revoked: that account may be connected already (the AlmaEd account, say), and revoking
  // would end that connection too.
  if (expectEmail && emailOf(t.id_token).toLowerCase() !== expectEmail.toLowerCase()) throw new WrongAccountError();
  if (!t.scope?.split(' ').includes(main ? EVENTS : APP_CREATED)) throw new CalendarScopeError();
  if (!t.refresh_token) throw new Error('Google did not return a refresh token. Try connecting again.');
  await disconnectPersonal(userId);
  const made = main
    ? null
    : await call(t.access_token, 'POST', '/calendars', {
        summary: 'AlmaED classes',
        timeZone: 'Asia/Kolkata',
        description: 'Your AlmaED classes. Updates automatically; disconnect from your AlmaED dashboard.',
      });
  await prisma.googleConnection.create({
    data: { userId, email: emailOf(t.id_token), refreshToken: seal(t.refresh_token), calendarId: main ? MAIN : made!.id },
  });
  personalCache.set(userId, { value: t.access_token, until: Date.now() + 50 * 60e3 });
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
    const value = (await token({ refresh_token: unseal(row.refreshToken), grant_type: 'refresh_token' })).access_token;
    personalCache.set(userId, { value, until: Date.now() + 50 * 60e3 });
    return value;
  } catch (err) {
    if (/invalid_grant|revoked|expired/i.test(String(err))) {
      await dropConnection(userId);
      return null;
    }
    throw err;
  }
}

// Forgets a person's connection and the events AlmaEd tracked for them.
async function dropConnection(userId: string) {
  personalCache.delete(userId);
  await prisma.$transaction([
    prisma.googleConnection.deleteMany({ where: { userId } }),
    prisma.calendarEvent.deleteMany({ where: { userId } }),
    prisma.appSetting.deleteMany({ where: { key: { in: [syncKey(userId), watchKey(userId)] } } }),
  ]);
}

/**
 * Disconnect: deletes the "AlmaED classes" calendar from their Google account and forgets the
 * connection. Google trouble doesn't stop the disconnect. A main calendar (MAIN) is left exactly as
 * it is, every event in it included: AlmaEd just stops keeping it in step.
 */
// Never revoked: Google's revoke ends everything this app may do in that Google account, so it
// would also cut the AlmaEd account's connection (emails, batch calendars) or the YouTube channel
// when it is the same account, and on a reconnect the access Google has just given (the new
// "AlmaED classes" calendar then failed with 401). Forgetting the token is enough; they can remove
// AlmaEd in Google Account → Security → Third-party access.
//
// The connection is forgotten BEFORE its calendar is deleted. Deleting the calendar makes Google
// report each of its events as deleted, and for an admin the two-way sync (google-pull.ts) took
// that as the admin deleting those classes: on 2026-11-29 a reconnect cancelled 9 real classes, and
// the families were sent cancellations. With the connection, its rows, sync token and watch already
// gone, those reports find nothing to act on.
export async function disconnectPersonal(userId: string) {
  const row = await prisma.googleConnection.findUnique({ where: { userId } });
  if (!row) return;
  const access = await personalToken(userId).catch((err) => {
    console.error('[google-calendar] disconnect:', err);
    return null;
  });
  await dropConnection(userId);
  if (!access || !row.calendarId || row.calendarId === MAIN) return;
  await call(access, 'DELETE', `/calendars/${encodeURIComponent(row.calendarId)}`).catch((err) =>
    console.error('[google-calendar] disconnect, calendar left in Google:', err),
  );
}

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

/**
 * Sends one email from the connected AlmaEd Gmail. Returns false when no Google account is
 * connected (the caller falls back to Resend); throws if Gmail refused it. With `invite`, the email
 * is a calendar invite, built as Google Calendar's own are: the HTML and the invite as two
 * versions of the message (Gmail and Outlook show the invite card), and the .ics attached for
 * clients that only open attachments.
 */
export async function sendGmail(to: string, subject: string, html: string, invite?: { method: InviteMethod; ics: string }): Promise<boolean> {
  if (!calendarConfigured()) return false;
  const access = await accessToken();
  if (!access) return false;
  const from = (await prisma.appSetting.findUnique({ where: { key: EMAIL_KEY } }))?.value;
  const mime = [
    ...(from ? [`From: AlmaEd <${from}>`] : []),
    `To: ${to}`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    'MIME-Version: 1.0',
    ...(invite
      ? [
          'Content-Type: multipart/mixed; boundary="almaed-mixed"',
          '',
          '--almaed-mixed',
          'Content-Type: multipart/alternative; boundary="almaed-alt"',
          '',
          '--almaed-alt',
          'Content-Type: text/html; charset=UTF-8',
          'Content-Transfer-Encoding: base64',
          '',
          b64(html),
          '--almaed-alt',
          `Content-Type: text/calendar; charset=UTF-8; method=${invite.method}`,
          'Content-Transfer-Encoding: base64',
          '',
          b64(invite.ics),
          '--almaed-alt--',
          '--almaed-mixed',
          'Content-Type: application/ics; name="invite.ics"',
          'Content-Disposition: attachment; filename="invite.ics"',
          'Content-Transfer-Encoding: base64',
          '',
          b64(invite.ics),
          '--almaed-mixed--',
        ]
      : ['Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', b64(html)]),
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

// Google limits how many calendar changes one account may make; past that it answers 403
// "usageLimits"/"rateLimitExceeded" for hours, and retrying every few minutes only keeps it
// blocked. For the AlmaEd account the batch calendars pause; a person's own just waits a run.
const PAUSE_KEY = 'googleCalendarPausedUntil';
const PAUSE_HOURS = 6;
export class CalendarLimitError extends Error {}
// The connection lacks a calendar permission: admin presses Reconnect, or the person connects again.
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
    if (res.status === 403 && /usageLimits|rateLimitExceeded|usage limits/i.test(detail)) throw new CalendarLimitError();
    throw new Error(`Google Calendar ${method}: HTTP ${res.status} ${detail}`);
  }
  return res.status === 204 ? null : ((await res.json()) as { id: string });
}

// classId: the class AlmaEd marked the event as (a main calendar's class events). mine: the account's
// own event, which it may move or delete (not one it was only invited to).
// emails: its guests' and whoever made it (not the account's own). series: the repeating event it is one date of.
export type GoogleEvent = { id: string; title: string; start: Date; end: Date; allDay: boolean; location?: string; meet?: string; link?: string; description?: string; classId?: string; mine: boolean; emails?: string[]; series?: string; stamp?: Date };
type GoogleItem = {
  id: string;
  status?: string;
  summary?: string;
  location?: string;
  hangoutLink?: string;
  htmlLink?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  recurrence?: string[]; // a repeating event
  recurringEventId?: string; // one date of a repeating event
  organizer?: { self?: boolean; email?: string }; // self: their own event (one they were invited to can't be moved by them)
  creator?: { self?: boolean; email?: string };
  attendees?: { self?: boolean; email?: string }[];
  // AlmaEd's marks: the start it last wrote, the class (a main calendar's events), and that AlmaEd
  // made the event (rather than taking one that was the admin's own).
  extendedProperties?: { private?: { almaedStart?: string; almaedClass?: string; almaedMade?: string } };
};
// An all-day event has a date only; it is shown from midnight IST.
const when = (t?: { dateTime?: string; date?: string }) => new Date(t?.dateTime ?? `${t?.date}T00:00:00+05:30`);

/**
 * The events on a connected person's main Google calendar between two times (an admin's calendar
 * account, shown beside the classes). null: not connected, or the read permission wasn't given.
 * ponytail: main calendar only; list their other calendars too if people ask for them.
 */
export async function personalEvents(userId: string, from: Date, to: Date): Promise<GoogleEvent[] | null> {
  const access = await personalToken(userId);
  if (!access) return null;
  try {
    // Every page: a year of weekly classes is more than one page holds.
    const items: GoogleItem[] = [];
    let page: string | undefined;
    do {
      const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '2500', ...(page && { pageToken: page }) });
      const data = (await call(access, 'GET', `/calendars/primary/events?${q}`)) as unknown as { items?: GoogleItem[]; nextPageToken?: string } | null;
      items.push(...(data?.items ?? []));
      page = data?.nextPageToken;
    } while (page);
    return items
      .filter((e) => e.status !== 'cancelled')
      .map((e) => ({
        id: e.id,
        title: e.summary || '(No title)',
        start: when(e.start),
        end: when(e.end),
        allDay: !e.start?.dateTime,
        location: e.location,
        meet: e.hangoutLink,
        link: e.htmlLink,
        // Google keeps a little HTML in descriptions; the panel shows plain text.
        description: e.description?.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim() || undefined,
        classId: e.extendedProperties?.private?.almaedClass,
        mine: e.organizer ? e.organizer.self === true : true, // invited: the organizer is someone else
        emails: [...new Set([e.organizer, e.creator, ...(e.attendees ?? [])].flatMap((p) => (p?.email && !p.self ? [p.email.toLowerCase()] : [])))],
        series: e.recurringEventId,
        stamp: stampOf(e) ?? undefined,
      }));
  } catch (err) {
    if (err instanceof CalendarReconnectError) return null;
    throw err;
  }
}

/**
 * Import from an admin's main calendar: the class keeps that very event (no copy is made). If AlmaEd
 * had already made its own event for the class there, it goes, after the class has moved over to the
 * admin's (so its deletion coming back finds no class). An event already some class's, or one the
 * account was only invited to, isn't taken. Returns whether the class now has that event.
 */
/**
 * One event of an admin's main calendar as a change would report it (the daily check in google-pull.ts,
 * for a class's event missing from the list): deleted, or where it starts now. null: can't read it.
 */
export async function mainEventState(userId: string, eventId: string): Promise<GoogleChange | null> {
  const access = await personalToken(userId);
  if (!access) return null;
  const e = (await call(access, 'GET', `/calendars/${MAIN}/events/${encodeURIComponent(eventId)}`)) as unknown as GoogleItem | null;
  // 404/410 (null): gone for good, as a delete.
  return {
    eventId,
    cancelled: !e || e.status === 'cancelled',
    start: e?.start?.dateTime ? new Date(e.start.dateTime) : null,
    stamp: e ? stampOf(e) : null,
    title: e?.summary?.trim() ?? '',
    meet: e?.hangoutLink,
    repeating: Boolean(e?.recurringEventId),
  };
}

/**
 * The "Notes by Gemini" document Google Meet attached to a class's event in an admin's main calendar
 * (Gemini's Take notes saves the notes in the meeting organizer's Drive and attaches them to the
 * event), as the Docs API returns it. null: no notes there (yet), or not connected. Throws
 * GeminiNotesError when the notes can't be read: the connection is from before Docs were asked for
 * (connect again), or the Google Docs API is off in the Cloud project.
 */
export async function geminiNotesDoc(userId: string, eventId: string): Promise<unknown | null> {
  const access = await personalToken(userId);
  if (!access) return null;
  const e = (await call(access, 'GET', `/calendars/${MAIN}/events/${encodeURIComponent(eventId)}`)) as unknown as {
    attachments?: { fileId?: string; title?: string; mimeType?: string }[];
  } | null;
  const doc = e?.attachments?.find((a) => a.fileId && a.mimeType === 'application/vnd.google-apps.document' && /gemini/i.test(a.title ?? ''));
  if (!doc) return null;
  const res = await fetch(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(doc.fileId!)}`, { headers: { Authorization: `Bearer ${access}` }, cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) {
    const detail = (await res.text()).slice(0, 300);
    if (/SERVICE_DISABLED|has not been used|is disabled/i.test(detail)) throw new GeminiNotesError('Turn on the Google Docs API in the Google Cloud project that has the sign-in client.');
    if (res.status === 401 || res.status === 403) throw new GeminiNotesError('Connect Google Calendar again on Admin → Calendar (Switch account, same email) and allow AlmaEd to see your Google Docs.');
    throw new Error(`Google Docs: HTTP ${res.status} ${detail}`);
  }
  return res.json();
}

export async function linkMainEvent(userId: string, classId: string, event: { id: string; mine: boolean }) {
  const conn = await prisma.googleConnection.findUnique({ where: { userId }, select: { calendarId: true } });
  if (conn?.calendarId !== MAIN || !event.mine) return false;
  const row = await prisma.calendarEvent.findUnique({ where: { classId_userId: { classId, userId } } });
  if (row?.eventId === event.id) return true;
  if (await prisma.calendarEvent.findFirst({ where: { userId, eventId: event.id }, select: { id: true } })) return false;
  const access = await personalToken(userId);
  if (!access) return false;
  const path = (id: string) => `/calendars/${MAIN}/events/${encodeURIComponent(id)}`;
  const had = row ? ((await call(access, 'GET', path(row.eventId))) as unknown as GoogleItem | null) : null;
  // The class already has one of the admin's own events: it keeps that one.
  if (had && had.status !== 'cancelled' && !had.extendedProperties?.private?.almaedMade) return false;
  if (row) await prisma.calendarEvent.update({ where: { id: row.id }, data: { eventId: event.id, calendarId: MAIN, hash: '' } });
  else await prisma.calendarEvent.create({ data: { classId, userId, calendarId: MAIN, eventId: event.id, hash: '' } });
  if (had && had.status !== 'cancelled') await call(access, 'DELETE', `${path(had.id)}?sendUpdates=none`).catch((err) => console.error('[google-calendar] import, copy left:', err));
  return true;
}

const stampOf = (e: GoogleItem) => {
  const at = e.extendedProperties?.private?.almaedStart;
  return at ? new Date(at) : null;
};
const syncKey = (userId: string) => `googleSyncToken:${userId}`;
const watchKey = (userId: string) => `googleWatch:${userId}`;

/**
 * A changed event in someone's "AlmaED classes" calendar: deleted, or where it starts now. stamp: the
 * start AlmaEd last wrote into it (null: not written by AlmaEd, or before stamps), see googleEdit.
 */
export type GoogleChange = { eventId: string; cancelled: boolean; start: Date | null; stamp: Date | null; title: string; meet?: string; repeating: boolean };

/**
 * What changed in someone's "AlmaED classes" calendar since the last call (Google's sync token, kept
 * in AppSetting). The first call (and the first after Google drops an old token) lists every event:
 * it takes the token and puts back class events missing there. Two calls at once: only the one that
 * moves the token on gets the changes, so none is applied twice. null: not connected.
 */
export async function calendarChanges(userId: string): Promise<GoogleChange[] | null> {
  const conn = await prisma.googleConnection.findUnique({ where: { userId }, select: { calendarId: true } });
  const access = conn?.calendarId ? await personalToken(userId) : null;
  if (!conn?.calendarId || !access) return null;
  const key = syncKey(userId);
  const had = (await prisma.appSetting.findUnique({ where: { key } }))?.value;
  const items: GoogleItem[] = [];
  let page: string | undefined;
  let next: string | undefined;
  do {
    const q = new URLSearchParams({ maxResults: '2500', ...(had && { syncToken: had }), ...(page && { pageToken: page }) });
    const data = (await call(access, 'GET', `/calendars/${encodeURIComponent(conn.calendarId)}/events?${q}`)) as unknown as {
      items?: GoogleItem[];
      nextPageToken?: string;
      nextSyncToken?: string;
    } | null;
    // 410: the token is too old, so start again (the next call's full list catches up); 404: the
    // calendar is gone, which the push sync turns into a disconnect.
    if (!data) {
      await prisma.appSetting.deleteMany({ where: { key } });
      return [];
    }
    items.push(...(data.items ?? []));
    page = data.nextPageToken;
    next = data.nextSyncToken;
  } while (page);
  if (!next) return [];
  if (!had) {
    await prisma.appSetting.upsert({ where: { key }, create: { key, value: next }, update: { value: next } });
    // The full list: a class event not in it went in Google while nobody looked. That is put back (a
    // blank hash makes the next push write it), never taken as a cancel.
    const rows = await prisma.calendarEvent.findMany({ where: { userId, calendarId: conn.calendarId }, select: { eventId: true } });
    const gone = missingEvents(rows.map((r) => r.eventId), items.map((e) => ({ id: e.id, cancelled: e.status === 'cancelled' })));
    if (gone.length) await prisma.calendarEvent.updateMany({ where: { userId, calendarId: conn.calendarId, eventId: { in: gone } }, data: { hash: '' } });
    return [];
  }
  const { count } = await prisma.appSetting.updateMany({ where: { key, value: had }, data: { value: next } });
  if (!count) return [];
  return items.map((e) => ({
    eventId: e.id,
    cancelled: e.status === 'cancelled',
    start: e.start?.dateTime ? new Date(e.start.dateTime) : null,
    stamp: stampOf(e),
    title: e.summary?.trim() ?? '',
    meet: e.hangoutLink,
    repeating: Boolean(e.recurrence?.length || e.recurringEventId),
  }));
}

type Watch = { id: string; secret: string; expires: number };

/**
 * Asks Google to call `url` whenever someone's "AlmaED classes" calendar changes, so an edit there
 * reaches AlmaEd in seconds. A channel lasts a few weeks; the cron renews it two days before it
 * ends (the old one just runs out). The token Google sends back with each call proves it's Google.
 */
export async function watchCalendar(userId: string, url: string) {
  const key = watchKey(userId);
  const had = await prisma.appSetting.findUnique({ where: { key } });
  if (had && (JSON.parse(had.value) as Watch).expires > Date.now() + 2 * 864e5) return;
  const conn = await prisma.googleConnection.findUnique({ where: { userId }, select: { calendarId: true } });
  const access = conn?.calendarId ? await personalToken(userId) : null;
  if (!conn?.calendarId || !access) return;
  const w = { id: randomUUID(), secret: randomBytes(24).toString('hex') };
  const made = (await call(access, 'POST', `/calendars/${encodeURIComponent(conn.calendarId)}/events/watch`, {
    id: w.id,
    type: 'web_hook',
    address: url,
    token: `${userId}.${w.secret}`,
    params: { ttl: String(30 * 86400) },
  })) as unknown as { expiration?: string } | null;
  if (!made) return;
  const value = JSON.stringify({ ...w, expires: Number(made.expiration) || Date.now() + 7 * 864e5 } satisfies Watch);
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/** Whose calendar a call from Google is about, or null if it isn't a channel AlmaEd made. */
export async function watchOwner(token: string | null, channelId: string | null) {
  const [userId, secret] = (token ?? '').split('.');
  const row = userId && secret ? await prisma.appSetting.findUnique({ where: { key: watchKey(userId) } }) : null;
  if (!row) return null;
  const w = JSON.parse(row.value) as Watch;
  const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
  return w.id === channelId && same(secret!, w.secret) ? userId! : null;
}

const first = (n: string) => n.trim().split(/\s+/)[0] ?? n;
const istWhen = (d: Date) =>
  `${d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', day: 'numeric', month: 'long' })}, ` +
  d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).toUpperCase();

/** Link that opens Google Calendar on "Add this calendar" for someone it is shared with. */
export const addCalendarUrl = (calendarId: string) =>
  `https://calendar.google.com/calendar/u/0?cid=${Buffer.from(calendarId).toString('base64').replace(/=+$/, '')}`;

// One event per class, no guests and no emails (sendUpdates=none). Once the class is over its
// title says so and the Meet link comes off, so nobody tries to join a finished class.
function eventFor(
  cls: { scheduledAt: Date; topic: string | null; meetLink: string | null },
  batch: { meetLink: string },
  studentNames: string[],
  ended: boolean,
) {
  const link = cls.meetLink ?? batch.meetLink;
  const start = cls.scheduledAt;
  const isTest = cls.topic?.startsWith('Test:') ?? false;
  const topic = cls.topic?.replace(/^Test:\s*/, '') || null;
  const who = studentNames.map(first).join(', ');
  const lines = [
    `${who ? `${who}’s` : 'AlmaED'} ${isTest ? 'test' : 'class'}: ${istWhen(start)} (IST)${ended ? ' - ended' : ''}`,
    ...(topic ? [`Topic: ${topic}`] : []),
    ...(ended
      ? []
      : [`${PLATFORMS[platformOf({ meetLink: link })].name}: ${link}`, 'Please join a few minutes early. For any questions, reply to the reminder email or contact +91 73630 88804.']),
    'Warm regards,\nTeam AlmaED',
  ];
  return {
    summary: `${ended ? '✓ Ended · ' : ''}AlmaED ${isTest ? 'Test' : 'Class'}${who ? ` · ${who}` : ''}${topic ? `: ${topic}` : ''}`,
    description: lines.join('\n\n'),
    location: ended ? '' : link,
    start: { dateTime: start.toISOString(), timeZone: 'Asia/Kolkata' },
    end: { dateTime: new Date(start.getTime() + CLASS_MINUTES * 60e3).toISOString(), timeZone: 'Asia/Kolkata' },
    reminders: { useDefault: false, overrides: ended ? [] : [{ method: 'popup', minutes: 30 }] },
  };
}

const hashOf = (event: unknown) => createHash('sha256').update(JSON.stringify(event)).digest('hex');
// CalendarEvent rows for events on a batch calendar have userId '' (one per class); rows with a
// real userId are events in that person's own "AlmaED classes" calendar.
const BATCH_ROW = '';

/**
 * Brings the batch calendars (AlmaEd account) and everyone's own connected calendars in line with
 * the classes of the next WINDOW_DAYS days. At most `budget` Google calls per run, most urgent
 * first (see plan()); the rest waits for the next run. One person's Google trouble only skips
 * that person; trouble with the AlmaEd account is thrown at the end, after everyone else's work.
 * batchId: only that batch (admin's button). userId: only that person (right after they connect).
 */
// ignorePause: admin pressing the button tries Google right away; only the cron waits out a pause.
export async function syncCalendar({
  budget = 300,
  batchId,
  userId,
  ignorePause = false,
}: { budget?: number; batchId?: string; userId?: string; ignorePause?: boolean } = {}) {
  if (!calendarConfigured()) return { skipped: 'GOOGLE_CALENDAR_CLIENT_ID/SECRET not set' };
  const now = new Date();
  const paused = (await prisma.appSetting.findUnique({ where: { key: PAUSE_KEY } }))?.value;
  const adminPaused = !ignorePause && !!paused && new Date(paused) > now;
  const admin = userId || adminPaused ? null : await accessToken();
  const connections = sealKeySet()
    ? await prisma.googleConnection.findMany({ where: { calendarId: { not: null }, ...(userId ? { userId } : {}) }, select: { userId: true, calendarId: true } })
    : [];
  // An admin's connected calendar gets every batch's classes, not just batches they belong to.
  const admins = connections.length
    ? new Set((await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true, id: { in: connections.map((c) => c.userId) } }, select: { id: true } })).map((u) => u.id))
    : new Set<string>();
  if (!admin && connections.length === 0) return adminPaused ? { paused } : { skipped: 'not connected' };
  // An admin's main calendar holds the whole imported year, so its classes are read that far ahead.
  const ahead = connections.some((c) => c.calendarId === MAIN && admins.has(c.userId)) ? MAIN_WINDOW_DAYS : WINDOW_DAYS;

  let calls = 0;
  const done = { removed: 0, updated: 0, added: 0, pending: 0 };
  const spend = () => (calls < budget ? (calls++, true) : false);

  const batches = await prisma.batch.findMany({
    where: {
      archivedAt: null,
      ...(batchId ? { id: batchId } : {}),
      ...(userId && !admins.has(userId) ? { OR: [{ teacherId: userId }, { students: { some: { studentId: userId } } }] } : {}),
    },
    select: {
      id: true,
      name: true,
      meetLink: true,
      googleCalendarId: true,
      workspace: true,
      teacher: { select: { id: true, isActive: true } },
      students: { select: { student: { select: { id: true, name: true, isActive: true } } } },
      classes: {
        where: {
          status: { in: ['SCHEDULED', 'COMPLETED'] },
          scheduledAt: { gte: new Date(now.getTime() - ENDED_DAYS * 24 * 3600e3), lte: new Date(now.getTime() + ahead * 24 * 3600e3) },
        },
        orderBy: { scheduledAt: 'asc' },
        select: { id: true, scheduledAt: true, status: true, topic: true, meetLink: true },
      },
    },
  });

  const failed = new Set<string>(); // people (or '' for the AlmaEd account) skipped for the rest of this run
  let adminError: unknown = null;

  // Each batch's own calendar on the AlmaEd account, made the first time it has classes.
  if (admin) {
    try {
      for (const batch of batches) {
        if (batch.googleCalendarId || !batch.classes.some((c) => !classEnded(c, now))) continue;
        if (!spend()) { done.pending++; continue; }
        const made = await call(admin, 'POST', '/calendars', { summary: `AlmaED · ${batch.name}`, timeZone: 'Asia/Kolkata', description: 'Class schedule from AlmaED. Updates automatically.' });
        batch.googleCalendarId = made!.id;
        await prisma.batch.update({ where: { id: batch.id }, data: { googleCalendarId: made!.id } });
      }
    } catch (err) {
      adminError = err;
      failed.add(BATCH_ROW);
    }
  }

  const calendarOf = new Map(connections.map((c) => [c.userId, c.calendarId!]));
  const want: Want[] = [];
  for (const batch of batches) {
    const students = batch.students.map((s) => s.student).filter((s) => s.isActive);
    const studentNames = students.map((s) => s.name);
    const targets: [string, string][] = [];
    if (admin && batch.googleCalendarId) targets.push([BATCH_ROW, batch.googleCalendarId]);
    // The Zoom dashboard's classes stay out of admins' own calendars (admin's choice, 2026-12-14):
    // its batch calendar and its teacher's and students' calendars still get them.
    const adminTargets = batch.workspace === 'zoom' ? [] : [...admins].map((id) => ({ id, isActive: true }));
    for (const person of [batch.teacher, ...students, ...adminTargets]) {
      const cal = person.isActive && calendarOf.get(person.id);
      if (cal && (!userId || person.id === userId)) targets.push([person.id, cal]);
    }
    for (const c of batch.classes) {
      const ended = classEnded(c, now);
      const event = eventFor(c, batch, studentNames, ended);
      const hash = hashOf(event);
      const near = c.scheduledAt.getTime() <= now.getTime() + WINDOW_DAYS * 24 * 3600e3;
      for (const [uid, calendarId] of targets) {
        if (calendarId === MAIN) {
          // An admin's main calendar: a new event is made in AlmaEd's format, marked with its class;
          // after that only its time is written (patch), so an event that was the admin's own keeps
          // its title, notes and guests. The marks tell AlmaEd's writes apart (googleEdit).
          const marks = { almaedStart: c.scheduledAt.toISOString(), almaedClass: c.id };
          const patch = { start: event.start, end: event.end, extendedProperties: { private: marks }, status: 'confirmed' };
          const made = { ...event, extendedProperties: { private: { ...marks, almaedMade: '1' } } };
          want.push({ key: `${c.id}:${uid}`, classId: c.id, batchId: batch.id, userId: uid, calendarId, scheduledAt: c.scheduledAt, ended, event: made, patch, hash: hashOf(patch) });
          continue;
        }
        if (!near) continue;
        // Admins' calendars sync back: the start AlmaEd writes rides along, so a drag there is told
        // from AlmaEd's own write exactly (googleEdit). Others' events stay as they were.
        const own = admins.has(uid) ? { ...event, extendedProperties: { private: { almaedStart: c.scheduledAt.toISOString() } } } : null;
        want.push({ key: `${c.id}:${uid}`, classId: c.id, batchId: batch.id, userId: uid, calendarId, scheduledAt: c.scheduledAt, ended, event: own ?? event, hash: own ? hashOf(own) : hash });
      }
    }
  }

  // Every row that may need work: its class is recent or ahead, or was deleted.
  const since = new Date(now.getTime() - ENDED_DAYS * 24 * 3600e3);
  const rows = await prisma.$queryRaw<(Omit<Have, 'cls'> & { status: string | null; scheduledAt: Date | null; batchId: string | null })[]>`
    SELECT ce.id, ce."classId", ce."userId", ce."calendarId", ce."eventId", ce.hash,
           c.status::text AS status, c."scheduledAt", c."batchId"
    FROM "CalendarEvent" ce LEFT JOIN "Class" c ON c.id = ce."classId"
    WHERE c.id IS NULL OR c."scheduledAt" >= ${since}`;
  const have: Have[] = rows
    .map(({ status, scheduledAt, batchId: b, ...r }) => ({ ...r, cls: status && scheduledAt && b ? { status, scheduledAt, batchId: b } : null }))
    // Only rows this run looks after: without the AlmaEd account (or the key), its rows (or
    // people's) are left alone rather than forgotten.
    // Personal rows without a calendar are from the first version's connections, left as they are.
    .filter((r) => (r.userId === BATCH_ROW ? !!admin : sealKeySet() && r.calendarId !== null))
    .filter((r) => (!userId || r.userId === userId) && (!batchId || r.cls?.batchId === batchId));

  const tokens = new Map<string, string | null>();
  const accessFor = async (uid: string) => {
    if (uid === BATCH_ROW) return admin;
    if (!tokens.has(uid)) tokens.set(uid, await personalToken(uid));
    return tokens.get(uid)!;
  };
  const goneCalendars = new Set<string>();

  // A main calendar's events over the sync's span, read once a run, only when a class is new there.
  const listed = new Map<string, GoogleEvent[]>();
  const mainEvents = async (uid: string) => {
    if (!listed.has(uid)) {
      listed.set(uid, (await personalEvents(uid, new Date(now.getTime() - ENDED_DAYS * 864e5), new Date(now.getTime() + MAIN_WINDOW_DAYS * 864e5))) ?? []);
    }
    return listed.get(uid)!;
  };
  // Events already some class's (every row, not just this run's batch).
  const taken = new Map<string, Set<string>>();
  const takenIn = async (uid: string) => {
    if (!taken.has(uid)) taken.set(uid, new Set((await prisma.calendarEvent.findMany({ where: { userId: uid }, select: { eventId: true } })).map((r) => r.eventId)));
    return taken.get(uid)!;
  };
  // Every batch, not just this run's, so a title is matched against all their names.
  let batchNames: { id: string; name: string }[] | null = null;
  const allBatches = async () => (batchNames ??= await prisma.batch.findMany({ where: { archivedAt: null }, select: { id: true, name: true } }));
  const events = (cal: string, id = '') => `/calendars/${encodeURIComponent(cal)}/events${id ? `/${encodeURIComponent(id)}` : ''}?sendUpdates=none`;

  // Zoom dashboard classes already in an admin's main calendar: the row goes first, so Google
  // reporting the event deleted finds no class to cancel (it was AlmaEd, not the admin); then the
  // event, only if AlmaEd made it (an admin's own event stays, just no longer a class's).
  if (!userId && admins.size) {
    const zoomClasses = (await prisma.class.findMany({ where: { batch: { workspace: 'zoom' }, scheduledAt: { gte: now } }, select: { id: true } })).map((c) => c.id);
    const zoomRows = zoomClasses.length ? await prisma.calendarEvent.findMany({ where: { calendarId: MAIN, userId: { in: [...admins] }, classId: { in: zoomClasses } } }) : [];
    for (const r of zoomRows) {
      if (!spend()) break;
      await prisma.calendarEvent.delete({ where: { id: r.id } }).catch(() => {});
      const access = await accessFor(r.userId);
      if (!access) continue;
      const e = (await call(access, 'GET', events(MAIN, r.eventId)).catch(() => null)) as unknown as GoogleItem | null;
      if (e && e.status !== 'cancelled' && e.extendedProperties?.private?.almaedMade && spend()) {
        await call(access, 'DELETE', events(MAIN, r.eventId)).catch((err) => console.error('[google-calendar] zoom class event left:', err));
        done.removed++;
      }
    }
  }

  // A calendar deleted on Google's side. A batch calendar is made again on the next run; a person
  // deleting their "AlmaED classes" calendar means they don't want it, so that is a disconnect.
  const calendarGone = async (w: Want) => {
    goneCalendars.add(w.calendarId);
    if (w.userId !== BATCH_ROW) return dropConnection(w.userId);
    await prisma.batch.update({ where: { id: w.batchId }, data: { googleCalendarId: null } });
    await prisma.calendarEvent.deleteMany({ where: { userId: BATCH_ROW, calendarId: w.calendarId } });
  };

  const apply = async (op: Op, access: string | null) => {
    if (op.kind === 'delete') {
      // In a main calendar only ever one date's event goes, never a whole weekly series: a row holds
      // a date's own id, and should one ever hold a series' (it has the repeat rule), it is only forgotten.
      const series =
        op.row.calendarId === MAIN &&
        access &&
        !!((await call(access, 'GET', `/calendars/${MAIN}/events/${encodeURIComponent(op.row.eventId)}`)) as unknown as GoogleItem | null)?.recurrence?.length;
      if (access && op.row.calendarId && !series) await call(access, 'DELETE', events(op.row.calendarId, op.row.eventId));
      await prisma.calendarEvent.delete({ where: { id: op.row.id } });
      done.removed++;
      return;
    }
    const w = op.want;
    if (!access) return; // they took the access back: the connection is already gone
    const row = op.kind === 'put' ? op.row : null;
    // The row is for a calendar that isn't theirs any more (an old "AlmaED classes" calendar, gone
    // or not): its event there goes if it can, and the class's event is made in the current one.
    const elsewhere = !!row?.calendarId && row.calendarId !== w.calendarId;
    if (elsewhere) await call(access, 'DELETE', events(row!.calendarId!, row!.eventId)).catch(() => null);
    // status: an event deleted in Google is only marked cancelled there; confirmed brings it back.
    // Not part of the hash, so adding it rewrote nothing. A main calendar's event gets only its patch.
    if (row && !elsewhere) {
      const path = events(row.calendarId ?? w.calendarId, row.eventId);
      if (await (w.patch ? call(access, 'PATCH', path, w.patch) : call(access, 'PUT', path, { ...(w.event as object), status: 'confirmed' }))) {
        await prisma.calendarEvent.update({ where: { id: row.id }, data: { hash: w.hash } });
        done.updated++;
        return;
      }
    }
    // A class new to a main calendar takes the event already there for it (imported, or the
    // admin's own at that time for that batch) rather than getting a copy beside it.
    if (!row && w.calendarId === MAIN) {
      const cls = { id: w.classId, batchId: w.batchId, scheduledAt: w.scheduledAt };
      const found = adoptable(cls, await mainEvents(w.userId), await takenIn(w.userId), await allBatches());
      if (found && (await call(access, 'PATCH', events(MAIN, found), w.patch))) {
        (await takenIn(w.userId)).add(found);
        await prisma.calendarEvent.create({ data: { classId: w.classId, userId: w.userId, calendarId: MAIN, eventId: found, hash: w.hash } });
        done.added++;
        return;
      }
    }
    // Deleted in Google, or new: (re)create it.
    const made = await call(access, 'POST', events(w.calendarId), w.event);
    if (!made) return calendarGone(w);
    const data = { eventId: made.id, hash: w.hash, calendarId: w.calendarId };
    if (row) await prisma.calendarEvent.update({ where: { id: row.id }, data });
    else await prisma.calendarEvent.create({ data: { classId: w.classId, userId: w.userId, ...data } });
    if (row) done.updated++; else done.added++;
  };

  for (const op of plan(want, have, now)) {
    const uid = op.kind === 'create' ? op.want.userId : op.row.userId;
    const cal = op.kind === 'create' ? op.want.calendarId : op.row.calendarId;
    if (failed.has(uid) || (cal && goneCalendars.has(cal))) continue;
    if (!spend()) { done.pending++; continue; }
    try {
      await apply(op, await accessFor(uid));
    } catch (err) {
      failed.add(uid);
      done.pending++;
      if (uid === BATCH_ROW) adminError = err;
      else if (err instanceof CalendarReconnectError) await disconnectPersonal(uid);
      else console.error(`[google-calendar] skipped ${uid} this run:`, err);
    }
  }

  if (adminError instanceof CalendarLimitError) {
    const until = new Date(Date.now() + PAUSE_HOURS * 3600e3).toISOString();
    await prisma.appSetting.upsert({ where: { key: PAUSE_KEY }, create: { key: PAUSE_KEY, value: until }, update: { value: until } });
    throw new CalendarLimitError(until);
  }
  if (adminError) throw adminError;
  // Google took every change: whatever pause there was is over.
  if (admin && paused && done.pending === 0) await prisma.appSetting.delete({ where: { key: PAUSE_KEY } }).catch(() => {});
  return done;
}
