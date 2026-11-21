import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

// The PushButton's subscribe (POST) and turn-off (DELETE) for the signed-in user's device.
export async function POST(request: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  const s = (await request.json().catch(() => null)) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  if (!s?.endpoint?.startsWith('https://') || !s.keys?.p256dh || !s.keys.auth) return NextResponse.json({ error: 'Bad subscription' }, { status: 400 });
  const data = { userId: session.user.id, p256dh: s.keys.p256dh.slice(0, 200), auth: s.keys.auth.slice(0, 100) };
  await prisma.pushSubscription.upsert({ where: { endpoint: s.endpoint.slice(0, 1000) }, create: { endpoint: s.endpoint.slice(0, 1000), ...data }, update: data });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await auth();
  const endpoint = ((await request.json().catch(() => null)) as { endpoint?: string } | null)?.endpoint;
  if (session && endpoint) await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: session.user.id } });
  return NextResponse.json({ ok: true });
}
