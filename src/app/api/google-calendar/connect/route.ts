import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { authUrl, calendarConfigured, DOCS_READ, EVENTS, personalCalendarConfigured, PERSONAL_SCOPES } from '@/lib/google-calendar';
import { FREEBUSY } from '@/lib/google-busy';

// Sends the browser to Google. Two kinds of connection: admin connects the AlmaEd account (?for
// absent), or someone connects their own calendar (?for=me): a teacher or student so their classes
// are written straight into it, an admin (Admin → Calendar, POST with the email typed in) so every
// class is, and its events show on the admin calendar. /api routes skip the middleware, so the
// checks are here. The state cookie ties the callback to this click; the mode cookie says which
// connection it is.
export async function GET(request: Request) {
  return start(request, new URL(request.url).searchParams.get('for') === 'me');
}

// Admin → Calendar's box: the email goes to Google as a hint (it opens on that account), and stays
// out of our URLs and logs.
export async function POST(request: Request) {
  const email = String((await request.formData()).get('email') ?? '').trim().slice(0, 200);
  return start(request, true, email || undefined);
}

async function start(request: Request, personal: boolean, email?: string) {
  const session = await auth();
  const url = new URL(request.url);
  const go = (to: string) => NextResponse.redirect(new URL(to, url.origin), 303);
  if (!session) return go('/login');
  if (!personal && session.user.role !== 'ADMIN') return go('/login');
  if (!(personal ? personalCalendarConfigured() : calendarConfigured())) {
    const home = !personal ? '/admin' : session.user.role === 'ADMIN' ? '/admin/calendar' : `/${session.user.role.toLowerCase()}`;
    return go(`${home}?calendar=not-configured`);
  }

  const state = randomBytes(16).toString('hex');
  // An admin's account is synced in its main calendar (EVENTS: its events, not its calendars).
  // And its Google Docs, to read the Gemini notes attached to its class events (gemini-notes.ts).
  const extra = { TEACHER: ` ${FREEBUSY}`, ADMIN: ` ${EVENTS} ${DOCS_READ}`, STUDENT: '' }[session.user.role];
  const res = NextResponse.redirect(authUrl(url.origin, state, personal ? PERSONAL_SCOPES + extra : undefined, email), 303);
  const cookie = { httpOnly: true, secure: true, sameSite: 'lax' as const, maxAge: 600, path: '/api/google-calendar' };
  res.cookies.set('gcal_state', state, cookie);
  res.cookies.set('gcal_mode', personal ? 'me' : 'admin', cookie);
  // The callback checks the account signed in to is this one.
  if (email) res.cookies.set('gcal_email', email, cookie);
  else res.cookies.delete({ name: 'gcal_email', path: '/api/google-calendar' });
  return res;
}
