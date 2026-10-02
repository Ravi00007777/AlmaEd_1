import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// A teacher or student stops AlmaEd writing to their calendar. The events already added stay;
// the cron stops updating them. (POST so a stray link can't do it.)
export async function POST(request: Request) {
  const session = await auth();
  const url = new URL(request.url);
  if (!session) return NextResponse.redirect(new URL('/login', url.origin), 303);
  await prisma.googleConnection.delete({ where: { userId: session.user.id } }).catch(() => {});
  await prisma.calendarEvent.deleteMany({ where: { userId: session.user.id } });
  return NextResponse.redirect(new URL(`/${session.user.role.toLowerCase()}?calendar=disconnected`, url.origin), 303);
}
