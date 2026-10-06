import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { disconnectPersonal } from '@/lib/google-calendar';

// A teacher or student stops AlmaEd writing to their Google account: the "AlmaED classes" calendar
// is deleted from it and the access handed back. (POST so a stray link can't do it.)
export async function POST(request: Request) {
  const session = await auth();
  const url = new URL(request.url);
  if (!session) return NextResponse.redirect(new URL('/login', url.origin), 303);
  await disconnectPersonal(session.user.id);
  return NextResponse.redirect(new URL(`/${session.user.role.toLowerCase()}?calendar=disconnected`, url.origin), 303);
}
