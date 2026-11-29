import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { disconnectPersonal } from '@/lib/google-calendar';

// Someone stops AlmaEd writing to their Google account: the "AlmaED classes" calendar is deleted
// from it and the token forgotten, not revoked (see disconnectPersonal). (POST so a stray link can't do it.)
export async function POST(request: Request) {
  const session = await auth();
  const url = new URL(request.url);
  if (!session) return NextResponse.redirect(new URL('/login', url.origin), 303);
  await disconnectPersonal(session.user.id);
  const home = session.user.role === 'ADMIN' ? '/admin/calendar' : `/${session.user.role.toLowerCase()}`;
  return NextResponse.redirect(new URL(`${home}?calendar=disconnected`, url.origin), 303);
}
