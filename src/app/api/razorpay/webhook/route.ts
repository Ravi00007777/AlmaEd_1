import { NextResponse } from 'next/server';
import { markPaidOnline, webhookSigned } from '@/lib/razorpay';

// Razorpay's webhook (event payment_link.paid), for payments whose browser never came back to the
// callback. Set it up in Razorpay with RAZORPAY_WEBHOOK_SECRET; without it this does nothing.
export async function POST(request: Request) {
  const body = await request.text();
  if (!webhookSigned(body, request.headers.get('x-razorpay-signature') ?? '')) return NextResponse.json({ ok: false }, { status: 401 });
  const e = JSON.parse(body) as { event?: string; payload?: { payment_link?: { entity?: { reference_id?: string } }; payment?: { entity?: { id?: string } } } };
  const reference = e.payload?.payment_link?.entity?.reference_id;
  if (e.event === 'payment_link.paid' && reference) await markPaidOnline(reference, e.payload?.payment?.entity?.id ?? '');
  return NextResponse.json({ ok: true });
}
