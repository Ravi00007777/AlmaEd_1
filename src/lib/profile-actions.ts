'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { supabaseAdmin, RESOURCES_BUCKET } from '@/lib/supabase';

// The browser shrinks the photo to a 256px JPEG before sending it, so a real
// upload is a few tens of KB; the cap only stops a hand-crafted big request.
const MAX_BYTES = 300 * 1024;

export async function uploadProfilePicture(formData: FormData): Promise<{ error?: string }> {
  const session = await auth();
  if (!session) return { error: 'Not logged in.' };

  const file = formData.get('image');
  if (!(file instanceof File) || file.size === 0) return { error: 'Choose a photo.' };
  if (file.type !== 'image/jpeg' || file.size > MAX_BYTES) return { error: 'That photo could not be used. Try another one.' };

  // One file per person, overwritten on change, so storage never grows past one small image each.
  const path = `avatars/${session.user.id}.jpg`;
  const { error } = await supabaseAdmin.storage
    .from(RESOURCES_BUCKET)
    .upload(path, await file.arrayBuffer(), { contentType: 'image/jpeg', upsert: true });
  if (error) return { error: `Upload failed: ${error.message}` };

  const { data } = supabaseAdmin.storage.from(RESOURCES_BUCKET).getPublicUrl(path);
  // The URL itself doesn't change on a new upload, so a version stops browsers showing the old photo.
  await prisma.user.update({ where: { id: session.user.id }, data: { image: `${data.publicUrl}?v=${Date.now()}` } });

  revalidatePath('/', 'layout');
  return {};
}

/** Student or teacher: turn the extra class reminder emails (1 day, 1 hour, 10 min) off or on. */
export async function setExtraReminders(formData: FormData) {
  const session = await auth();
  if (!session) return;
  const userId = session.user.id;
  if (formData.get('on') === 'yes') await prisma.emailOptout.deleteMany({ where: { userId } });
  else await prisma.emailOptout.upsert({ where: { userId }, create: { userId }, update: {} });
  revalidatePath(`/${session.user.role.toLowerCase()}/profile`);
}
