import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { connectYouTube } from '@/lib/recordings';

// Google sends admin back here. The refresh token is stored encrypted and never shown; the page
// they land on names the connected channel, so a personal channel picked by mistake is obvious.
export async function GET(request: NextRequest) {
  const session = await auth();
  const url = new URL(request.url);
  if (session?.user.role !== 'ADMIN') return NextResponse.redirect(new URL('/login', url.origin));
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/admin/recordings?youtube=${result}`, url.origin));
    res.headers.set('Cache-Control', 'no-store');
    res.cookies.delete({ name: 'yt_state', path: '/api/admin/youtube' });
    return res;
  };

  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (!code || !state || state !== request.cookies.get('yt_state')?.value) return back('failed');
  try {
    await connectYouTube(code, url.origin);
  } catch (err) {
    console.error('[recordings] YouTube connect failed:', err instanceof Error ? err.message : err);
    return back('failed');
  }
  return back('connected');
}
