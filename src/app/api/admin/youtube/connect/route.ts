import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { youtubeAuthUrl, youtubeConfigured } from '@/lib/recordings';

// Admin connects the AlmaEd YouTube channel (once). The state cookie ties the callback to this click.
export async function GET(request: Request) {
  const session = await auth();
  const url = new URL(request.url);
  if (session?.user.role !== 'ADMIN') return NextResponse.redirect(new URL('/login', url.origin));
  if (!youtubeConfigured()) return NextResponse.redirect(new URL('/admin/recordings?youtube=not-configured', url.origin));

  const state = randomBytes(16).toString('hex');
  const res = NextResponse.redirect(youtubeAuthUrl(url.origin, state));
  res.cookies.set('yt_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/api/admin/youtube' });
  return res;
}
