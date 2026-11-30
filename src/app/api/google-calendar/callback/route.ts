import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { CalendarScopeError, connect, connectPersonal, syncCalendar, watchCalendar, WrongAccountError } from '@/lib/google-calendar';

// Google sends the browser back here after access is allowed: the AlmaEd account (admin), or
// someone's own calendar (an admin's calendar account goes back to Admin → Calendar).
export async function GET(request: NextRequest) {
  const session = await auth();
  const url = new URL(request.url);
  if (!session) return NextResponse.redirect(new URL('/login', url.origin));
  const personal = request.cookies.get('gcal_mode')?.value === 'me';
  const home = !personal ? '/admin' : session.user.role === 'ADMIN' ? '/admin/calendar' : `/${session.user.role.toLowerCase()}`;
  const back = (result: string) => NextResponse.redirect(new URL(`${home}?calendar=${result}`, url.origin));
  if (!personal && session.user.role !== 'ADMIN') return NextResponse.redirect(new URL('/login', url.origin));

  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (!code || !state || state !== request.cookies.get('gcal_state')?.value) return back('failed');
  try {
    if (personal) {
      // An admin's typed-in email must be the account they signed in to.
      // An admin's is synced in its main calendar, where the classes already are.
      await connectPersonal(code, url.origin, session.user.id, request.cookies.get('gcal_email')?.value, session.user.role === 'ADMIN');
      // Their classes go in right away rather than on the next cron run (an admin's: the soonest
      // 60 events now, the rest over the next runs).
      await syncCalendar({ userId: session.user.id, budget: 60 }).catch((err) => console.error('[google-calendar] first sync:', err));
      // An admin's calendar is watched, so a class moved or deleted there changes in AlmaEd.
      if (session.user.role === 'ADMIN') {
        await watchCalendar(session.user.id, `${url.origin}/api/google-calendar/push`).catch((err) => console.error('[google-calendar] watch:', err));
      }
    } else {
      await connect(code, url.origin);
    }
  } catch (err) {
    if (err instanceof CalendarScopeError) return back('scope');
    if (err instanceof WrongAccountError) return back('wrong-account');
    console.error('[google-calendar] connect failed:', err);
    return back('failed');
  }
  const res = back('connected');
  res.cookies.delete({ name: 'gcal_state', path: '/api/google-calendar' });
  res.cookies.delete({ name: 'gcal_mode', path: '/api/google-calendar' });
  res.cookies.delete({ name: 'gcal_email', path: '/api/google-calendar' });
  return res;
}
