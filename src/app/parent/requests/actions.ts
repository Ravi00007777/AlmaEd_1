'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { sendEmails } from '@/lib/notify';
import { requireParent } from '@/lib/parent-session';
import { REQUEST_LABEL, REQUEST_TYPES, type RequestType } from '@/lib/requests';

/** A parent's request about one of their own children; admin is emailed (never through the relay). */
export async function createRequest(_: unknown, formData: FormData): Promise<{ error?: string; ok?: boolean }> {
  const parent = await requireParent();
  const studentId = String(formData.get('studentId') ?? '');
  const type = String(formData.get('type') ?? '') as RequestType;
  const message = String(formData.get('message') ?? '').trim().slice(0, 2000);
  if (!parent.childIds.includes(studentId)) return { error: 'Please pick your child.' };
  if (!REQUEST_TYPES.includes(type)) return { error: 'Please pick what you need.' };
  if (message.length < 3) return { error: 'Please tell us a little more.' };
  const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(String(formData.get(k) ?? '')) ? new Date(`${formData.get(k)}T00:00:00+05:30`) : null);
  const classId = String(formData.get('classId') ?? '') || null;
  // A class to move must be one of the child's own.
  if (classId && !(await prisma.class.findFirst({ where: { id: classId, batch: { students: { some: { studentId } } } }, select: { id: true } }))) {
    return { error: 'Please pick one of your child’s classes.' };
  }
  if (type === 'LEAVE' && !date('fromDate')) return { error: 'Please give the first day of leave.' };
  const req = await prisma.parentRequest.create({
    data: { parentId: parent.id, studentId, type, message, classId: type === 'RESCHEDULE' ? classId : null, fromDate: type === 'LEAVE' ? date('fromDate') : null, toDate: type === 'LEAVE' ? date('toDate') : null },
  });
  const to = (process.env.REQUEST_ALERT_EMAILS ?? process.env.LEAD_ALERT_EMAILS ?? '').split(',').map((e) => e.trim()).filter(Boolean);
  if (to.length) {
    const site = process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app';
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    await sendEmails(
      to.map((email) => ({ email })),
      `Parent request: ${REQUEST_LABEL[type]} (${parent.name})`,
      `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6"><p>${esc(parent.name)}: ${esc(REQUEST_LABEL[type])}</p><p>${esc(message)}</p><p><a href="${site}/admin/requests#${req.id}">Open in Requests</a></p></div>`,
    ).catch((err) => console.error('[requests] alert failed:', err));
  }
  revalidatePath('/parent/requests');
  return { ok: true };
}
