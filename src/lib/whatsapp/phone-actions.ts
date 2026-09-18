'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { toJid } from './redact';
import { wa } from './config';

// The WhatsApp number is the one field the relay cannot work without, so it is
// editable in three places: a teacher's own dashboard, a student's own
// dashboard (their parent's number), and the admin's people lists.
// `waJid` is always written together with `phone` — nothing else keeps them in
// step, and a stale JID would send messages to the wrong person.

const schema = z.object({ phone: z.string().trim().max(30) });

async function savePhone(userId: string, phone: string) {
  const trimmed = phone.trim();
  const jid = trimmed ? toJid(trimmed, wa.countryCode) : null;
  if (trimmed && !jid) {
    return { error: 'Add the country code, for example +91 98765 43210.' };
  }
  await prisma.user.update({ where: { id: userId }, data: { phone: trimmed || null, waJid: jid } });
  return { error: undefined as string | undefined };
}

/** A teacher or student saving their own WhatsApp number. */
export async function saveMyPhone(_: unknown, formData: FormData) {
  const session = await auth();
  if (!session) return { error: 'Not authorized.' };

  const parsed = schema.safeParse({ phone: formData.get('phone') ?? '' });
  if (!parsed.success) return { error: 'That number is too long.' };

  const result = await savePhone(session.user.id, parsed.data.phone);
  revalidatePath('/teacher');
  revalidatePath('/student');
  return result;
}

/** Admin saving someone else's WhatsApp number from the teachers/students list. */
export async function saveUserPhone(_: unknown, formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') return { error: 'Not authorized.' };

  const userId = formData.get('userId');
  const parsed = schema.safeParse({ phone: formData.get('phone') ?? '' });
  if (typeof userId !== 'string' || !parsed.success) return { error: 'Invalid input' };

  const result = await savePhone(userId, parsed.data.phone);
  revalidatePath('/admin/teachers');
  revalidatePath('/admin/students');
  return result;
}
