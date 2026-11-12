'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { demoRequested } from '@/lib/email-templates';
import { demoSlots } from '@/lib/demo-slots';
import { istYmd } from '@/lib/ist';

export type BookResult = { error?: string; ok?: string } | undefined;

const optional = (v: FormDataEntryValue | null) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const schema = z.object({
  studentName: z.string().trim().min(2, 'Enter the student’s name').max(80),
  phone: z.string().regex(/^\+?[\d\s-]{10,16}$/, 'Enter a phone number with at least 10 digits'),
  email: z.string().email('Enter a valid email').optional(),
  grade: z.string().trim().max(40).optional(),
  note: z.string().trim().max(500).optional(),
  slot: z.string().optional(),
});

/** Free slots now, as the /book page offers them. */
export async function openDemoSlots() {
  const today = istYmd(new Date());
  const [windows, slots, holidays, leaves] = await Promise.all([
    prisma.teacherAvailability.findMany({ where: { teacher: { isActive: true } } }),
    prisma.weeklySlot.findMany({ where: { batch: { archivedAt: null } }, select: { weekday: true, time: true, batch: { select: { teacherId: true } } } }),
    prisma.holiday.findMany({ where: { date: { gte: today } } }),
    prisma.teacherLeave.findMany({ where: { to: { gte: today } } }),
  ]);
  return demoSlots(windows, slots.map((s) => ({ teacherId: s.batch.teacherId, weekday: s.weekday, time: s.time })), holidays, leaves);
}

/** Public /book page: saves the request and emails admins. No DemoClass, so nothing reaches the relay. */
export async function requestDemo(_: BookResult, formData: FormData): Promise<BookResult> {
  if (optional(formData.get('website'))) return { ok: 'Thanks! We’ll call you soon.' }; // bots fill the hidden field
  const parsed = schema.safeParse({
    studentName: formData.get('studentName') ?? '',
    phone: String(formData.get('phone') ?? '').trim(),
    email: optional(formData.get('email')),
    grade: optional(formData.get('grade')),
    note: optional(formData.get('note')),
    slot: optional(formData.get('slot')),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the details' };
  const d = parsed.data;

  let slot: Date | null = null;
  if (d.slot && d.slot !== 'call') {
    const open = await openDemoSlots();
    slot = open.find((s) => s.toISOString() === d.slot) ?? null;
    if (!slot) return { error: 'That time was just taken. Pick another.' };
  }

  // A cap on open requests, so the form can't be used to flood admins with email.
  const [samePhone, lastHour] = await Promise.all([
    prisma.demoRequest.count({ where: { phone: d.phone, status: 'NEW' } }),
    prisma.demoRequest.count({ where: { createdAt: { gte: new Date(Date.now() - 3600e3) } } }),
  ]);
  if (samePhone >= 3) return { ok: 'We already have your request and will call you soon.' };
  if (lastHour >= 30) return { error: 'Too many requests right now. Please try again later.' };

  const r = await prisma.demoRequest.create({
    data: { studentName: d.studentName, phone: d.phone, email: d.email ?? null, grade: d.grade ?? null, note: d.note ?? null, slot },
  });
  const admins = await prisma.user.findMany({ where: { role: 'ADMIN', isActive: true }, select: { email: true, altEmails: true } });
  const m = demoRequested(r, `${(process.env.NEXTAUTH_URL || '').replace(/\/$/, '')}/admin/demos`);
  await sendEmails(admins, m.subject, m.html);
  return { ok: 'Thanks! We’ll confirm the demo with you soon.' };
}

/** Admin → Demo classes: a request is dealt with (booked, or not wanted). */
export async function closeDemoRequest(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return;
  await prisma.demoRequest.updateMany({ where: { id: String(formData.get('id') ?? '') }, data: { status: 'DONE' } });
  revalidatePath('/admin/demos');
}
