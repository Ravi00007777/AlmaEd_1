'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { REQUEST_STATUSES, type RequestStatus } from '@/lib/requests';

/** Status and a reply the parent sees in their portal. */
export async function updateRequest(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  const status = String(formData.get('status') ?? '') as RequestStatus;
  if (!REQUEST_STATUSES.includes(status)) return;
  const reply = String(formData.get('adminReply') ?? '').trim().slice(0, 2000) || null;
  await prisma.parentRequest.updateMany({ where: { id: String(formData.get('id') ?? '') }, data: { status, adminReply: reply } });
  revalidatePath('/admin/requests');
  revalidatePath('/parent/requests');
}
