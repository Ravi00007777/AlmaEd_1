import { NextResponse } from 'next/server';
import { waEnabled } from '@/lib/whatsapp/config';
import { handleMessage, verifySignature, type WebhookPayload } from '@/lib/whatsapp/relay';

// gowa posts every inbound WhatsApp message here, signed with
// WHATSAPP_WEBHOOK_SECRET. A non-2xx answer makes gowa retry, so anything
// that isn't a transport failure still answers 200.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!waEnabled()) return NextResponse.json({ error: 'WhatsApp relay is off' }, { status: 503 });

  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get('X-Hub-Signature-256'))) {
    return NextResponse.json({ error: 'Bad signature' }, { status: 401 });
  }

  const event = JSON.parse(raw) as { event?: string; device_id?: string; payload?: WebhookPayload };
  const p = event.payload;
  // 1:1 chats only — skip groups, status updates and channels.
  const oneToOne = /@(s\.whatsapp\.net|lid)$/.test(String(p?.chat_id || p?.from || ''));
  if (event.event !== 'message' || !p || p.is_from_me || !oneToOne) return NextResponse.json({ ok: true });

  try {
    const result = await handleMessage(String(event.device_id), p);
    return NextResponse.json({ ok: true, result });
  } catch (err) {
    console.error('[whatsapp] relay failed:', err);
    // Let gowa retry: the inbound message id makes a repeat delivery a no-op.
    return NextResponse.json({ error: 'relay failed' }, { status: 500 });
  }
}
