'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { LEAD_STATUSES, type LeadStatusName } from '@/lib/leads';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  return session;
}

/** Status and counsellor (an admin; blank = nobody). */
export async function updateLead(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('leadId') ?? '');
  const status = String(formData.get('status') ?? '') as LeadStatusName;
  const counsellorId = String(formData.get('counsellorId') ?? '');
  if (!LEAD_STATUSES.includes(status)) return;
  if (counsellorId && !(await prisma.user.findFirst({ where: { id: counsellorId, role: 'ADMIN' }, select: { id: true } }))) return;
  await prisma.lead.updateMany({ where: { id }, data: { status, counsellorId: counsellorId || null } });
  revalidatePath('/admin/leads');
  revalidatePath(`/admin/leads/${id}`);
}

export async function addLeadNote(formData: FormData) {
  const session = await requireAdmin();
  const leadId = String(formData.get('leadId') ?? '');
  const body = String(formData.get('body') ?? '').trim().slice(0, 2000);
  if (!body || !(await prisma.lead.findUnique({ where: { id: leadId }, select: { id: true } }))) return;
  await prisma.leadNote.create({ data: { leadId, body, authorId: session.user.id } });
  revalidatePath(`/admin/leads/${leadId}`);
}
