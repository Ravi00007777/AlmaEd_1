import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { logActivity } from '@/lib/activity';
import { formatRupees } from '@/lib/upi';

// Online fee payments through Razorpay Payment Links, like Wise's online payments: the parent pays
// by card, UPI or netbanking on Razorpay's page, and the fee request marks itself received. Off
// until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set (Vercel env); RAZORPAY_WEBHOOK_SECRET is
// optional (the webhook catches payments whose browser never came back).
export const razorpayOn = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
const hmac = (secret: string, data: string) => createHmac('sha256', secret).update(data).digest('hex');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// A link's reference is the fee request's id and a time (Razorpay wants each reference unique, and a
// parent may open the page twice); cuids have no "-".
export const referenceOf = (paymentId: string, now = Date.now()) => `${paymentId}-${now}`;
export const paymentOf = (reference: string) => reference.split('-')[0];

/** A Razorpay page to pay this fee request; back to `callbackUrl` afterwards. Null if Razorpay said no. */
export async function paymentLink(p: { id: string; amount: number; note: string | null; student: { name: string; email: string } }, callbackUrl: string) {
  const res = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Basic ${Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64')}` },
    body: JSON.stringify({
      amount: Math.round(p.amount * 100), // paise
      currency: 'INR',
      reference_id: referenceOf(p.id),
      description: (p.note || `AlmaED fees for ${p.student.name}`).slice(0, 2048),
      customer: { name: p.student.name, email: p.student.email },
      callback_url: callbackUrl,
      callback_method: 'get',
    }),
  });
  if (!res.ok) {
    console.error('[razorpay] link failed', res.status, (await res.text()).slice(0, 200));
    return null;
  }
  return ((await res.json()) as { short_url: string }).short_url;
}

/** Razorpay's signature on the parent's return from the payment page. */
export const callbackSigned = (q: { linkId: string; reference: string; status: string; paymentId: string; signature: string }) =>
  !!process.env.RAZORPAY_KEY_SECRET && same(hmac(process.env.RAZORPAY_KEY_SECRET, `${q.linkId}|${q.reference}|${q.status}|${q.paymentId}`), q.signature);

/** Razorpay's signature on a webhook body. */
export const webhookSigned = (body: string, signature: string) => !!process.env.RAZORPAY_WEBHOOK_SECRET && same(hmac(process.env.RAZORPAY_WEBHOOK_SECRET, body), signature);

/** The fee request is received: once, however many times Razorpay tells us. */
export async function markPaidOnline(reference: string, razorpayPaymentId: string) {
  const id = paymentOf(reference);
  const { count } = await prisma.payment.updateMany({
    where: { id, status: 'PENDING' },
    data: { status: 'PAID', parentPaidAt: new Date(), parentReference: `Razorpay ${razorpayPaymentId}`.slice(0, 100) },
  });
  if (count !== 1) return;
  const p = await prisma.payment.findUnique({ where: { id }, select: { amount: true, student: { select: { name: true } } } });
  if (p) await logActivity('payment', `Received ${formatRupees(Number(p.amount))} from ${p.student.name} online (Razorpay)`);
}
