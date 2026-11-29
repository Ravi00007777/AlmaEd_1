import { NextResponse } from 'next/server';
import { callbackSigned, markPaidOnline } from '@/lib/razorpay';

// The parent's browser, back from Razorpay's payment page: marks the fee received if Razorpay signed
// a paid status, then back to their Fees page.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = {
    linkId: url.searchParams.get('razorpay_payment_link_id') ?? '',
    reference: url.searchParams.get('razorpay_payment_link_reference_id') ?? '',
    status: url.searchParams.get('razorpay_payment_link_status') ?? '',
    paymentId: url.searchParams.get('razorpay_payment_id') ?? '',
    signature: url.searchParams.get('razorpay_signature') ?? '',
  };
  const paid = q.status === 'paid' && callbackSigned(q);
  if (paid) await markPaidOnline(q.reference, q.paymentId);
  return NextResponse.redirect(new URL(`/student/payments?online=${paid ? 'paid' : 'not-paid'}`, url.origin));
}
