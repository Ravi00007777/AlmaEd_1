// Admin's UPI ID, shown to parents on their Fees page and in payment emails. Kept in AppSetting.
import { prisma } from '@/lib/prisma';

const UPI_KEY = 'upiId';

// name@bank, as UPI apps accept it: e.g. almaed@okicici, 9876543210@ybl.
export const UPI_ID = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9]{1,63}$/;

export async function getUpiId(): Promise<string | null> {
  return (await prisma.appSetting.findUnique({ where: { key: UPI_KEY } }))?.value ?? null;
}

export async function saveUpiId(upiId: string) {
  await prisma.appSetting.upsert({ where: { key: UPI_KEY }, create: { key: UPI_KEY, value: upiId }, update: { value: upiId } });
}

/** A upi://pay link: on a phone it opens GPay, PhonePe, Paytm etc. with the amount filled in. */
export function upiPayLink(upiId: string, amount: number, note: string) {
  const params = new URLSearchParams({ pa: upiId, pn: 'AlmaEd', am: amount.toFixed(2), cu: 'INR', tn: note.slice(0, 50) });
  return `upi://pay?${params.toString()}`;
}

export const formatRupees = (amount: number) =>
  `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
