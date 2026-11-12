import { formatRupees } from '@/lib/upi';

/** "10%" or "500" (rupees) off `amount` -> what's due and how to describe it; null when there's no discount. */
export function applyDiscount(amount: number, raw: string): { due: number; label: string } | { error: string } | null {
  const s = raw.trim().replace(/^₹\s*/, '');
  if (!s) return null;
  const m = /^(\d+(?:\.\d{1,2})?)\s*(%)?$/.exec(s);
  if (!m) return { error: 'Write the discount as 10% or as a rupee amount like 500.' };
  const n = Number(m[1]);
  const off = m[2] ? Math.round(amount * n) / 100 : n;
  if (n <= 0 || (m[2] && n >= 100) || off >= amount) return { error: 'The discount must be more than 0 and less than the amount.' };
  return { due: Math.round((amount - off) * 100) / 100, label: m[2] ? `${n}%` : formatRupees(n) };
}
