'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { LEAD_STATUSES, type LeadStatus } from '@/lib/leads';

/** Admin → Leads: saves a lead's status, follow-up date and note. */
export async function saveLead(formData: FormData) {
  if ((await auth())?.user.role !== 'ADMIN') return;
  const id = String(formData.get('id') ?? '');
  if (!/^(demo|trial):\w+$/.test(id)) return;
  const raw = String(formData.get('status') ?? '');
  const status: LeadStatus = raw in LEAD_STATUSES ? (raw as LeadStatus) : 'NEW';
  const date = String(formData.get('followUpOn') ?? '');
  const followUpOn = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  const note = String(formData.get('note') ?? '').trim().slice(0, 500) || null;
  await prisma.leadFollowUp.upsert({ where: { id }, create: { id, status, followUpOn, note }, update: { status, followUpOn, note } });
  revalidatePath('/admin/leads');
}
