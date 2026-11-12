'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';
import { paymentRequest } from '@/lib/email-templates';
import { UPI_ID, formatRupees, getUpiId, saveUpiId } from '@/lib/upi';
import { parseEmails } from '@/lib/batch-emails';
import { logActivity } from '@/lib/activity';
import { saveReceiptDetails } from '@/lib/receipt-details';
import { applyDiscount } from '@/lib/discount';
import { formatIstDay } from '@/lib/ist';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  return session;
}

const createPaymentSchema = z.object({
  studentId: z.string().min(1, 'Pick a student'),
  teacherId: z.string().min(1, 'Pick a teacher'),
  amount: z.coerce.number().positive('Amount must be greater than 0'),
  note: z.string().trim().max(200).optional(),
});

export async function createPayment(_: unknown, formData: FormData) {
  const session = await requireAdmin();

  const parsed = createPaymentSchema.safeParse({
    studentId: formData.get('studentId'),
    teacherId: formData.get('teacherId'),
    amount: formData.get('amount'),
    note: formData.get('note') || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }
  // An optional discount: the payment's amount is what's due after it; the full amount is kept beside it.
  const discount = applyDiscount(parsed.data.amount, String(formData.get('discount') ?? ''));
  if (discount && 'error' in discount) return { error: discount.error };
  const reason = String(formData.get('discountReason') ?? '').trim().slice(0, 120) || null;
  // Optional due date, a yyyy-mm-dd from the date box, kept as that day's IST midnight.
  const dueDate = String(formData.get('dueDate') ?? '');
  const dueAt = /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? new Date(`${dueDate}T00:00:00+05:30`) : null;

  const payment = await prisma.payment.create({
    data: {
      ...parsed.data,
      amount: discount ? discount.due : parsed.data.amount,
      recordedById: session.user.id,
      ...(discount && { discount: { create: { original: parsed.data.amount, label: discount.label, reason } } }),
      ...(dueAt && { dueDate: { create: { dueAt } } }),
    },
    include: { student: { select: { email: true, altEmails: true } } },
  });

  // Tell the family straight away; "Send payment link" on the row sends it again.
  await emailPaymentRequest(payment.id, [payment.student.email, ...payment.student.altEmails]);

  revalidatePath('/admin/payments');
  return { error: undefined };
}

/** The payment email: amount, what for, the UPI ID, and a link to the family's Fees page. Returns addresses not sent. */
async function emailPaymentRequest(paymentId: string, to: string[]) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { student: { select: { name: true } }, discount: true, dueDate: true } });
  if (!payment) return to;
  const feesUrl = `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/student/payments`;
  const d = payment.discount;
  const mail = paymentRequest(payment.student.name, formatRupees(Number(payment.amount)), payment.note, await getUpiId(), feesUrl, d && { original: formatRupees(Number(d.original)), label: d.label, reason: d.reason }, payment.dueDate && formatIstDay(payment.dueDate.dueAt));
  return sendEmails(to.map((email) => ({ email })), mail.subject, mail.html);
}

export type SendLinkResult = { error?: string; sentTo?: string[] };

/** "Send payment link" on a pending payment's row, to the addresses admin left in the box. */
export async function sendPaymentLink(_: unknown, formData: FormData): Promise<SendLinkResult> {
  await requireAdmin();
  const paymentId = String(formData.get('paymentId') ?? '');
  const parsed = parseEmails(String(formData.get('to') ?? ''));
  if ('bad' in parsed) return { error: `"${parsed.bad}" is not an email address.` };
  if (parsed.emails.length === 0) return { error: 'Enter at least one email address.' };

  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, select: { status: true } });
  if (!payment) return { error: 'Payment not found.' };
  if (payment.status === 'PAID') return { error: 'This payment is already received.' };

  const failed = await emailPaymentRequest(paymentId, parsed.emails);
  if (failed.length === parsed.emails.length) return { error: 'Could not send the email. Check that the AlmaEd Google account is connected on the Overview page.' };
  if (failed.length) return { error: `Sent, except to ${failed.join(', ')}.`, sentTo: parsed.emails.filter((e) => !failed.includes(e)) };
  return { sentTo: parsed.emails };
}

export async function markPaymentStatus(formData: FormData) {
  await requireAdmin();

  const paymentId = formData.get('paymentId');
  const status = formData.get('status');
  if (typeof paymentId !== 'string' || (status !== 'PAID' && status !== 'PENDING')) return;

  // Back to pending means the money did not arrive: the parent's "I've paid" is cleared too.
  const p = await prisma.payment.update({
    where: { id: paymentId },
    data: status === 'PAID' ? { status } : { status, parentPaidAt: null, parentReference: null },
    select: { amount: true, student: { select: { name: true } } },
  });
  await logActivity('payment', `Marked ${formatRupees(Number(p.amount))} from ${p.student.name} as ${status === 'PAID' ? 'received' : 'pending'}`);
  revalidatePath('/admin/payments');
  revalidatePath('/student/payments');
}

export async function setUpiId(_: unknown, formData: FormData) {
  await requireAdmin();
  const upiId = String(formData.get('upiId') ?? '').trim();
  if (!UPI_ID.test(upiId)) return { error: 'Enter a UPI ID like almaed@okicici.', saved: false };
  await saveUpiId(upiId);
  revalidatePath('/admin/payments');
  revalidatePath('/student/payments');
  return { error: undefined, saved: true };
}

/** Admin: address, GSTIN and footer note printed on every fee receipt. */
export async function setReceiptDetails(formData: FormData) {
  await requireAdmin();
  const field = (k: string, max: number) => String(formData.get(k) ?? '').trim().slice(0, max);
  const gstin = field('gstin', 15).toUpperCase();
  await saveReceiptDetails({
    address: field('address', 300),
    gstin: /^[0-9A-Z]{15}$/.test(gstin) ? gstin : '',
    footer: field('footer', 500),
  });
  revalidatePath('/admin/payments');
}
