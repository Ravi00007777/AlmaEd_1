import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { CalendarScopeError, connect, connectPersonal, syncCalendar } from '@/lib/google-calendar';
import { connectImport, WrongAccountError } from '@/lib/google-import';

// Google sends the browser back here after access is allowed: the AlmaEd account (admin), a
// teacher's or student's own calendar, or the Gmail admin verified to import classes from.
export async function GET(request: NextRequest) {
  const session = await auth();
  const url = new URL(request.url);
  if (!session) return NextResponse.redirect(new URL('/login', url.origin));
  const mode = request.cookies.get('gcal_mode')?.value;
  const personal = mode === 'me';
  const home = personal ? `/${session.user.role.toLowerCase()}` : mode === 'import' ? '/admin/calendar' : '/admin';
  const back = (result: string) => NextResponse.redirect(new URL(`${home}?calendar=${result}`, url.origin));
  if (!personal && session.user.role !== 'ADMIN') return NextResponse.redirect(new URL('/login', url.origin));

  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (!code || !state || state !== request.cookies.get('gcal_state')?.value) return back('failed');
  try {
    if (personal) {
      await connectPersonal(code, url.origin, session.user.id);
      // Their classes go in right away rather than on the next cron run.
      await syncCalendar({ userId: session.user.id, budget: 60 }).catch((err) => console.error('[google-calendar] first sync:', err));
    } else if (mode === 'import') {
      await connectImport(code, url.origin, request.cookies.get('gcal_hint')?.value ?? '');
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
  res.cookies.delete({ name: 'gcal_hint', path: '/api/google-calendar' });
  return res;
}
