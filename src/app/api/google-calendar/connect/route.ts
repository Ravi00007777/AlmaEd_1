import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { authUrl, calendarConfigured } from '@/lib/google-calendar';

// Admin: send the browser to Google to connect the AlmaEd calendar. /api routes skip the
// middleware, so the admin check is here. The state cookie ties the callback to this click.
export async function GET(request: Request) {
  const session = await auth();
  const { origin } = new URL(request.url);
  if (session?.user.role !== 'ADMIN') return NextResponse.redirect(new URL('/login', origin));
  if (!calendarConfigured()) return NextResponse.redirect(new URL('/admin?calendar=not-configured', origin));

  const state = randomBytes(16).toString('hex');
  const res = NextResponse.redirect(authUrl(origin, state));
  res.cookies.set('gcal_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/api/google-calendar' });
  return res;
}
