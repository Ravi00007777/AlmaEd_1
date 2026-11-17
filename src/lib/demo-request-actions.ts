'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { consultationAssigned, demoRequested } from '@/lib/email-templates';
import { demoSlots } from '@/lib/demo-slots';
import { istYmd } from '@/lib/ist';
import { dayBlocked, freeTeachers } from '@/lib/availability';
import { istSlot } from '@/lib/reschedule';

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

// Free hours of active teachers, or only of a booking link's hosts.
async function availability(teacherIds?: string[]) {
  const today = istYmd(new Date());
  const only = teacherIds?.length ? { teacherId: { in: teacherIds } } : {};
  const [windows, slots, holidays, leaves] = await Promise.all([
    prisma.teacherAvailability.findMany({ where: { teacher: { isActive: true }, ...only } }),
    prisma.weeklySlot.findMany({ where: { batch: { archivedAt: null } }, select: { weekday: true, time: true, batch: { select: { teacherId: true } } } }),
    prisma.holiday.findMany({ where: { date: { gte: today } } }),
    prisma.teacherLeave.findMany({ where: { to: { gte: today } } }),
  ]);
  return { windows, busy: slots.map((s) => ({ teacherId: s.batch.teacherId, weekday: s.weekday, time: s.time })), holidays, leaves };
}

/** Free slots now, as the /book page offers them (only the hosts' free hours for a booking link). */
export async function openDemoSlots(teacherIds?: string[]) {
  const a = await availability(teacherIds);
  return demoSlots(a.windows, a.busy, a.holidays, a.leaves);
}

// The link's host for a request: of the hosts free at that time (any host for "call me"), the one
// given the fewest requests through this link so far (round-robin, like Wise's booking links).
async function pickHost(link: { id: string; teacherIds: string[] }, slot: Date | null) {
  let hosts = link.teacherIds;
  if (slot) {
    const a = await availability(link.teacherIds);
    const { weekday, time } = istSlot(slot);
    hosts = [...freeTeachers(a.windows, a.busy, weekday, time, 60)].filter((t) => !dayBlocked(istYmd(slot), t, a.holidays, a.leaves));
  }
  if (!hosts.length) return null;
  const given = await prisma.bookingLinkRequest.groupBy({ by: ['teacherId'], where: { linkId: link.id, teacherId: { in: hosts } }, _count: true });
  const count = (t: string) => given.find((g) => g.teacherId === t)?._count ?? 0;
  return [...hosts].sort((x, y) => count(x) - count(y))[0];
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

  // A booking link (/book?link=<slug>): only its hosts' free times, and the request goes to one of them.
  const slug = optional(formData.get('link'));
  const link = slug ? await prisma.bookingLink.findFirst({ where: { slug, active: true } }) : null;

  let slot: Date | null = null;
  if (d.slot && d.slot !== 'call') {
    const open = await openDemoSlots(link?.teacherIds);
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

  // The link's title leads the note, so admins see it wherever the request shows (demo_requests unchanged).
  const note = link ? `[${link.title}]${d.note ? ` ${d.note}` : ''}` : (d.note ?? null);
  const r = await prisma.demoRequest.create({
    data: { studentName: d.studentName, phone: d.phone, email: d.email ?? null, grade: d.grade ?? null, note, slot },
  });
  if (link) {
    const teacherId = await pickHost(link, slot);
    await prisma.bookingLinkRequest.create({ data: { requestId: r.id, linkId: link.id, teacherId } });
    const host = teacherId ? await prisma.user.findUnique({ where: { id: teacherId }, select: { name: true, email: true, altEmails: true } }) : null;
    // The host hears what and when, never the family's phone or email (admin confirms and connects them).
    if (host) {
      const h = consultationAssigned(host.name, link.title, link.minutes, d.studentName, d.grade ?? null, slot);
      await sendEmails([host], h.subject, h.html);
    }
  }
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

const slugOf = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'booking';

/** Admin → Demo classes: a new booking link with its own title, length and host teachers. */
export async function createBookingLink(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const title = String(formData.get('title') ?? '').trim().slice(0, 80);
  const minutes = Number(formData.get('minutes'));
  if (title.length < 3 || ![15, 30, 45, 60].includes(minutes)) return;
  const description = String(formData.get('description') ?? '').trim().slice(0, 500) || null;
  const picked = formData.getAll('teacherIds').map(String);
  const teacherIds = (await prisma.user.findMany({ where: { id: { in: picked }, role: 'TEACHER', isActive: true }, select: { id: true } })).map((t) => t.id);
  let slug = slugOf(title);
  for (let n = 2; await prisma.bookingLink.findUnique({ where: { slug }, select: { id: true } }); n++) slug = `${slugOf(title)}-${n}`;
  await prisma.bookingLink.create({ data: { slug, title, description, minutes, teacherIds } });
  revalidatePath('/admin/demos');
}

/** Admin: switch a booking link off (its page then shows the usual demo booking) or back on. */
export async function toggleBookingLink(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const link = await prisma.bookingLink.findUnique({ where: { id: String(formData.get('id') ?? '') }, select: { id: true, active: true } });
  if (!link) return;
  await prisma.bookingLink.update({ where: { id: link.id }, data: { active: !link.active } });
  revalidatePath('/admin/demos');
}
