'use server';

import { createHash } from 'crypto';
import { headers } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { normalizePhone } from '@/lib/leads';

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(80),
  email: z.string().trim().toLowerCase().email('Please enter a valid email').max(120),
  phone: z.string().max(30),
  college: z.string().trim().min(2, 'Please enter your college').max(120),
  degree: z.string().trim().min(2, 'Please enter your degree and year').max(120),
  subjects: z.array(z.string().max(40)).min(1, 'Pick at least one subject').max(6),
  classes: z.array(z.string().max(20)).min(1, 'Pick the classes you can teach').max(8),
  experience: z.string().trim().max(2000).optional(),
  availability: z.string().trim().max(300).optional(),
  website: z.string().max(0).optional(), // honeypot
});

/** A mentor application (public): honeypot, 3 an hour per visitor, admin emailed. */
export async function applyToTeach(_: unknown, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  const parsed = schema.safeParse({ ...Object.fromEntries(formData), subjects: formData.getAll('subjects'), classes: formData.getAll('classes') });
  if (!parsed.success) return formData.get('website') ? { ok: true } : { error: parsed.error.issues[0]?.message ?? 'Please check the form.' };
  const { website: _h, phone: raw, ...data } = parsed.data;
  const phone = normalizePhone(raw);
  if (!phone) return { error: 'Please enter a valid phone number.' };
  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const ipHash = ip ? createHash('sha256').update(`${process.env.NEXTAUTH_SECRET ?? ''}|${ip}`).digest('hex').slice(0, 32) : null;
  if (ipHash && (await prisma.mentorApplication.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 3600e3) } } })) >= 3) {
    return { error: 'Too many applications from here. Please try again later.' };
  }
  const app = await prisma.mentorApplication.create({ data: { ...data, phone, experience: data.experience || null, availability: data.availability || null, ipHash } });
  const to = (process.env.HIRING_ALERT_EMAILS ?? process.env.LEAD_ALERT_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean);
  if (to.length) {
    const site = process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app';
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    await sendEmails(
      to.map((email) => ({ email })),
      `Mentor application: ${app.name} (${app.college})`,
      `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6"><p>${esc(app.name)} · ${esc(app.college)} · ${esc(app.degree)}</p><p>${esc(app.subjects.join(', '))} · ${esc(app.classes.join(', '))}</p><p><a href="${site}/admin/hiring#${app.id}">Open in Hiring</a></p></div>`,
    ).catch((err) => console.error('[hiring] alert failed:', err));
  }
  return { ok: true };
}
