// Pure helpers for leads (docs/ROADMAP.md, Phase 1 items 3-4), tested in test/leads.test.ts.

export const LEAD_STATUSES = ['NEW', 'CONTACTED', 'DEMO_SCHEDULED', 'DEMO_DONE', 'ENROLLED', 'LOST'] as const;
export type LeadStatusName = (typeof LEAD_STATUSES)[number];
export const STATUS_LABEL: Record<LeadStatusName, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  DEMO_SCHEDULED: 'Demo scheduled',
  DEMO_DONE: 'Demo done',
  ENROLLED: 'Enrolled',
  LOST: 'Lost',
};

/** A phone number as digits with country code (India by default), or null if it can't be one. */
export function normalizePhone(raw: string): string | null {
  const plus = raw.trim().startsWith('+');
  let d = raw.replace(/\D/g, '');
  if (!plus && d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (!plus && d.length === 10) d = `91${d}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

/** A plain wa.me chat link (opens WhatsApp on the admin's own phone; not the relay). */
export const waLink = (phone: string, text?: string) => `https://wa.me/${phone}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

export const gradeLabel = (g: string | null) => (!g ? '—' : g === 'college' ? 'College' : `Class ${g}`);

// The public form allows this many leads an hour from one visitor.
export const LEADS_PER_HOUR = 5;
