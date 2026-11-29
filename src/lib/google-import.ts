import { prisma } from '@/lib/prisma';
import { seal, sealKeySet, unseal } from '@/lib/token-seal';
import { authUrl, calendarConfigured, callbackUrl, CalendarScopeError, emailOf, token } from '@/lib/google-calendar';

// Admin → Calendar → "Import from Google Calendar": classes already scheduled in someone's Google
// Calendar come into AlmaEd. Admin types the Gmail that has them and verifies it with Google
// (read-only access, kept apart from the AlmaEd account in google-calendar.ts that sends emails),
// then presses Fetch, checks the batch guessed for each event and imports the ticked ones.
// Nothing is pulled by itself, and nothing is ever changed in that Google account.

const READONLY = 'https://www.googleapis.com/auth/calendar.readonly';
const TOKEN_KEY = 'googleImportRefreshToken'; // sealed, like teachers' tokens
const EMAIL_KEY = 'googleImportEmail';
const API = 'https://www.googleapis.com/calendar/v3';
// ponytail: next 90 days, one page (250 events) per calendar; page through if a term needs more.
const DAYS = 90;

export const importConfigured = () => calendarConfigured() && sealKeySet();

export const importAuthUrl = (origin: string, state: string, email: string) =>
  authUrl(origin, state, `openid email ${READONLY}`, email);

/** They signed in to a different Google account than the email they typed. */
export class WrongAccountError extends Error {}

/** The same Google account: Gmail ignores dots and a +tag in the name, and capitals anywhere. */
export function sameAccount(a: string, b: string) {
  const norm = (e: string) => {
    const [name = '', domain = ''] = e.trim().toLowerCase().split('@');
    return /^(gmail|googlemail)\.com$/.test(domain) ? `${name.split('+')[0]!.replace(/\./g, '')}@gmail.com` : `${name}@${domain}`;
  };
  return norm(a) === norm(b);
}

/** Finishes Verify: the account must be the email admin typed; keeps its refresh token. */
export async function connectImport(code: string, origin: string, expected: string) {
  const t = await token({ code, grant_type: 'authorization_code', redirect_uri: callbackUrl(origin) });
  const email = emailOf(t.id_token);
  if (expected && !sameAccount(email, expected)) throw new WrongAccountError(email);
  // Full calendar access (an account that already gave AlmaEd more) reads just as well.
  if (!t.scope?.split(' ').some((x) => x === READONLY || x === 'https://www.googleapis.com/auth/calendar')) throw new CalendarScopeError();
  if (!t.refresh_token) throw new Error('Google did not return a refresh token. Try again.');
  await disconnectImport();
  for (const [key, value] of [[TOKEN_KEY, seal(t.refresh_token)], [EMAIL_KEY, email]] as const) {
    await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }
}

export async function importEmail() {
  const rows = await prisma.appSetting.findMany({ where: { key: { in: [TOKEN_KEY, EMAIL_KEY] } } });
  const value = (k: string) => rows.find((r) => r.key === k)?.value;
  return value(TOKEN_KEY) ? value(EMAIL_KEY) || 'connected' : null;
}

// Only forgets the token, never revokes it: Google's revoke drops everything this app may do in
// that account, which would also cut the AlmaEd account's connection or a teacher's own calendar
// when it is the same Google account. They can remove AlmaEd in Google Account → Security.
export async function disconnectImport() {
  await prisma.appSetting.deleteMany({ where: { key: { in: [TOKEN_KEY, EMAIL_KEY] } } });
}

// null when not connected, or the access was taken back in Google (then the connection is dropped).
async function importToken() {
  const row = await prisma.appSetting.findUnique({ where: { key: TOKEN_KEY } });
  if (!row) return null;
  try {
    return (await token({ refresh_token: unseal(row.value), grant_type: 'refresh_token' })).access_token;
  } catch (err) {
    if (!/invalid_grant|revoked|expired/i.test(String(err))) throw err;
    await prisma.appSetting.deleteMany({ where: { key: { in: [TOKEN_KEY, EMAIL_KEY] } } });
    return null;
  }
}

async function get<T>(access: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${access}` }, cache: 'no-store' });
  if (!res.ok) throw new Error(`Google Calendar: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

export type GoogleEvent = {
  id: string;
  calendar: string; // the calendar's name, shown in the preview
  status?: string;
  summary?: string;
  start?: { dateTime?: string; date?: string };
  hangoutLink?: string;
  conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] };
};

/**
 * The upcoming events of every calendar the account owns or can edit (holiday and birthday
 * calendars are read-only, so they're left out), except AlmaEd's own: the batch calendars and the
 * "AlmaED classes" calendar it writes classes into. null when not connected.
 */
export async function fetchGoogleEvents(now = new Date()): Promise<GoogleEvent[] | null> {
  const access = await importToken();
  if (!access) return null;
  const ours = new Set(
    (await prisma.batch.findMany({ where: { googleCalendarId: { not: null } }, select: { googleCalendarId: true } })).map((b) => b.googleCalendarId),
  );
  const list = await get<{ items?: { id: string; summary?: string; summaryOverride?: string }[] }>(access, '/users/me/calendarList?minAccessRole=writer');
  const calendars = (list.items ?? []).filter((c) => !ours.has(c.id) && c.summary !== 'AlmaED classes');
  const q = new URLSearchParams({
    timeMin: now.toISOString(),
    timeMax: new Date(now.getTime() + DAYS * 864e5).toISOString(),
    singleEvents: 'true', // a repeating event comes as each of its dates
    orderBy: 'startTime',
    maxResults: '250',
  });
  const events: GoogleEvent[] = [];
  for (const c of calendars) {
    const body = await get<{ items?: Omit<GoogleEvent, 'calendar'>[] }>(access, `/calendars/${encodeURIComponent(c.id)}/events?${q}`);
    events.push(...(body.items ?? []).map((e) => ({ ...e, calendar: c.summaryOverride ?? c.summary ?? c.id })));
  }
  return events;
}

export type ImportRow = { scheduledAt: Date; title: string; calendar: string; batchId: string | null; meetLink: string | null };

/**
 * Events that can be classes (a set start time: all-day and cancelled ones are left out), soonest
 * first, each with a batch guessed from its title: the longest batch name the title contains.
 */
export function importRows(events: GoogleEvent[], batches: { id: string; name: string }[]): ImportRow[] {
  const longestFirst = batches.filter((b) => b.name.trim()).sort((a, b) => b.name.length - a.name.length);
  return events
    .filter((e) => e.status !== 'cancelled' && e.start?.dateTime)
    .map((e) => {
      const title = (e.summary ?? '').trim();
      const batch = longestFirst.find((b) => title.toLowerCase().includes(b.name.trim().toLowerCase()));
      const video = e.hangoutLink ?? e.conferenceData?.entryPoints?.find((p) => p.entryPointType === 'video')?.uri;
      return {
        scheduledAt: new Date(e.start!.dateTime!),
        title,
        calendar: e.calendar,
        batchId: batch?.id ?? null,
        meetLink: video?.startsWith('https://') ? video : null,
      };
    })
    .sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
}

/** The class topic: the event title without the batch's name ("Class 5 Maths - Fractions" → "Fractions"). */
export function importTopic(title: string, batchName: string): string | null {
  const at = title.toLowerCase().indexOf(batchName.trim().toLowerCase());
  const rest = at < 0 ? title : title.slice(0, at) + title.slice(at + batchName.trim().length);
  return rest.replace(/^[\s\-–—:|·,]+|[\s\-–—:|·,]+$/g, '').replace(/\s{2,}/g, ' ').slice(0, 200) || null;
}
