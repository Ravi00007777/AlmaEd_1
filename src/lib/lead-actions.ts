'use server';

import { createHash } from 'crypto';
import { headers } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { LEADS_PER_HOUR, gradeLabel, normalizePhone, waLink } from '@/lib/leads';
import { isReferralCode } from '@/lib/referral';

const leadSchema = z.object({
  source: z.enum(['book', 'diagnostic']),
  grade: z.string().max(10).optional(),
  board: z.string().max(40).optional(),
  subjects: z.array(z.string().max(40)).max(6).default([]),
  goal: z.string().max(60).optional(),
  parentName: z.string().trim().min(2, 'Please enter your name').max(80),
  phone: z.string().max(30),
  email: z.string().trim().email().max(120).optional().or(z.literal('')),
  city: z.string().trim().max(60).optional(),
  slot: z.string().max(60).optional(),
  referralCode: z.string().max(12).optional(),
  // Honeypot: a field people never see. Anything in it means a bot.
  website: z.string().max(0).optional(),
});

export type LeadInput = z.input<typeof leadSchema>;

/** Saves a public lead (booking flow or diagnostic), rate-limited per visitor, and alerts admin. */
export async function createLead(input: LeadInput): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const parsed = leadSchema.safeParse(input);
  if (!parsed.success) {
    // A filled honeypot gets a quiet "ok", so the bot learns nothing.
    if (input.website) return { ok: true, id: '' };
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Please check the form.' };
  }
  const { website: _honeypot, phone: rawPhone, email, ...data } = parsed.data;
  const phone = normalizePhone(rawPhone);
  if (!phone) return { ok: false, error: 'Please enter a valid WhatsApp number.' };

  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const ipHash = ip ? createHash('sha256').update(`${process.env.NEXTAUTH_SECRET ?? ''}|${ip}`).digest('hex').slice(0, 32) : null;
  if (ipHash && (await prisma.lead.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 3600e3) } } })) >= LEADS_PER_HOUR) {
    return { ok: false, error: 'Too many requests. Please try again in an hour, or call us.' };
  }

  // A referral code counts only if it is a real parent's.
  const ref = data.referralCode?.toUpperCase();
  const referralCode = ref && isReferralCode(ref) && (await prisma.parent.findUnique({ where: { referralCode: ref }, select: { id: true } })) ? ref : null;
  const lead = await prisma.lead.create({ data: { ...data, referralCode, phone, email: email || null, ipHash } });
  await alertNewLead(lead).catch((err) => console.error('[leads] alert failed:', err));
  return { ok: true, id: lead.id };
}

// Email to LEAD_ALERT_EMAILS and/or a POST to LEAD_WEBHOOK_URL. Never through the WhatsApp relay.
async function alertNewLead(lead: { id: string; source: string; parentName: string; phone: string; grade: string | null; board: string | null; goal: string | null; subjects: string[]; city: string | null; slot: string | null }) {
  const summary = [
    `${lead.parentName} · +${lead.phone}`,
    `${gradeLabel(lead.grade)}${lead.board ? ` · ${lead.board}` : ''}${lead.goal ? ` · ${lead.goal}` : ''}`,
    lead.subjects.length ? `Subjects: ${lead.subjects.join(', ')}` : '',
    lead.city ? `City: ${lead.city}` : '',
    lead.slot ? `Preferred time: ${lead.slot}` : '',
  ].filter(Boolean);
  const site = process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app';
  const to = (process.env.LEAD_ALERT_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
  await Promise.all([
    to.length &&
      sendEmails(
        to.map((email) => ({ email })),
        `New ${lead.source === 'diagnostic' ? 'diagnostic' : 'demo'} lead: ${lead.parentName}`,
        `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${summary.map((l) => `<p style="margin:0 0 6px">${esc(l)}</p>`).join('')}` +
          `<p><a href="${site}/admin/leads/${lead.id}">Open in Leads</a> · <a href="${waLink(lead.phone)}">WhatsApp</a></p></div>`,
      ),
    process.env.LEAD_WEBHOOK_URL &&
      fetch(process.env.LEAD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'lead.created', lead: { ...lead, url: `${site}/admin/leads/${lead.id}` } }),
        signal: AbortSignal.timeout(5000),
      }),
  ]);
}
