import { NextResponse, type NextRequest } from 'next/server';
import { auth } from '@/lib/auth';
import { connect } from '@/lib/google-calendar';

// Google sends the admin back here after they allow calendar access.
export async function GET(request: NextRequest) {
  const session = await auth();
  const url = new URL(request.url);
  const back = (result: string) => NextResponse.redirect(new URL(`/admin?calendar=${result}`, url.origin));
  if (session?.user.role !== 'ADMIN') return NextResponse.redirect(new URL('/login', url.origin));

  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (!code || !state || state !== request.cookies.get('gcal_state')?.value) return back('failed');
  try {
    await connect(code, url.origin);
  } catch (err) {
    console.error('[google-calendar] connect failed:', err);
    return back('failed');
  }
  const res = back('connected');
  res.cookies.delete({ name: 'gcal_state', path: '/api/google-calendar' });
  return res;
}
