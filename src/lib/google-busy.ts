import { prisma } from '@/lib/prisma';
import { unseal } from '@/lib/token-seal';

// A teacher's busy times from their own Google Calendar (free/busy only: no event titles or
// details), so classes aren't moved onto them. Uses the connection made in lib/google-calendar.ts.
// ponytail: refreshes the token itself rather than touching google-calendar.ts, which the
// WhatsApp relay's cron runs; fold into personalToken there if that file is ever opened up.

export const FREEBUSY = 'https://www.googleapis.com/auth/calendar.freebusy';
const CLIENT_ID = process.env.GOOGLE_CALENDAR_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || '';
const CLIENT_SECRET = process.env.GOOGLE_CALENDAR_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '';

/**
 * When the person is busy in their primary Google Calendar between from and to. Empty when they
 * never connected, didn't allow free/busy, or Google failed: Google trouble never blocks anything.
 */
export async function googleBusy(userId: string, from: Date, to: Date): Promise<{ start: Date; end: Date }[]> {
  try {
    const row = await prisma.googleConnection.findUnique({ where: { userId }, select: { refreshToken: true } });
    if (!row || !CLIENT_ID) return [];
    const t = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, refresh_token: unseal(row.refreshToken), grant_type: 'refresh_token' }),
      cache: 'no-store',
    });
    if (!t.ok) return [];
    const access = ((await t.json()) as { access_token?: string }).access_token;
    const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
      method: 'POST',
      headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), items: [{ id: 'primary' }] }),
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { calendars?: { primary?: { busy?: { start: string; end: string }[] } } };
    return (body.calendars?.primary?.busy ?? []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
  } catch (err) {
    console.error('[google-busy]', err instanceof Error ? err.message : err);
    return [];
  }
}
