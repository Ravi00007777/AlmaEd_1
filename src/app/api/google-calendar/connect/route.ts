import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { authUrl, calendarConfigured, personalCalendarConfigured, PERSONAL_SCOPES } from '@/lib/google-calendar';
import { FREEBUSY } from '@/lib/google-busy';
import { importAuthUrl, importConfigured } from '@/lib/google-import';

// Sends the browser to Google. Two kinds of connection: admin connects the AlmaEd account (?for
// absent), or a teacher or student connects their own calendar (?for=me), so their classes are
// written straight into it. Admin can also verify any Gmail (?for=import&email=) to import the
// classes already in its calendar (lib/google-import.ts). /api routes skip the middleware, so the
// checks are here. The state cookie ties the callback to this click; the mode cookie says which
// connection it is.
export async function GET(request: Request) {
  const session = await auth();
  const url = new URL(request.url);
  const personal = url.searchParams.get('for') === 'me';
  if (!session) return NextResponse.redirect(new URL('/login', url.origin));
  if (!personal && session.user.role !== 'ADMIN') return NextResponse.redirect(new URL('/login', url.origin));
  const cookie = { httpOnly: true, secure: true, sameSite: 'lax' as const, maxAge: 600, path: '/api/google-calendar' };
  const state = randomBytes(16).toString('hex');

  if (url.searchParams.get('for') === 'import') {
    const back = (result: string) => NextResponse.redirect(new URL(`/admin/calendar?calendar=${result}`, url.origin));
    const email = (url.searchParams.get('email') ?? '').trim().toLowerCase().slice(0, 254);
    if (!importConfigured()) return back('not-configured');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return back('bad-email');
    const res = NextResponse.redirect(importAuthUrl(url.origin, state, email));
    res.cookies.set('gcal_state', state, cookie);
    res.cookies.set('gcal_mode', 'import', cookie);
    res.cookies.set('gcal_hint', email, cookie);
    return res;
  }

  if (!(personal ? personalCalendarConfigured() : calendarConfigured())) {
    const home = personal ? `/${session.user.role.toLowerCase()}` : '/admin';
    return NextResponse.redirect(new URL(`${home}?calendar=not-configured`, url.origin));
  }

  const scopes = session.user.role === 'TEACHER' ? `${PERSONAL_SCOPES} ${FREEBUSY}` : PERSONAL_SCOPES;
  const res = NextResponse.redirect(authUrl(url.origin, state, personal ? scopes : undefined));
  res.cookies.set('gcal_state', state, cookie);
  res.cookies.set('gcal_mode', personal ? 'me' : 'admin', cookie);
  return res;
}
