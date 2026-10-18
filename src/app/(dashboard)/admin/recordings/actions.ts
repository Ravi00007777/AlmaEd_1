'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { refreshRecordings, rotateStream, startRecording } from '@/lib/recordings';
import { isCuid } from '@/lib/recording-status';

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  return session;
}

// Plain forms on the Recordings page: each action lands back on the page with a short message.
const done = (msg: string): never => {
  revalidatePath('/admin/recordings');
  redirect(`/admin/recordings?msg=${encodeURIComponent(msg)}`);
};
const failure = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong.');

/** Check now: asks YouTube for this recording's status, whatever the time. */
export async function checkRecording(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const row = isCuid(id) ? await prisma.classRecording.findUnique({ where: { id } }) : null;
  if (!row) return done('Recording not found.');
  let msg;
  try {
    const [changed] = await refreshRecordings([row]);
    msg = changed ? `Status is now ${changed.next.toLowerCase().replace('_', ' ')}.` : 'No change.';
  } catch (err) {
    msg = failure(err);
  }
  done(msg);
}

/** Retry recording: a fresh broadcast for a class whose recording went missing. */
export async function retryRecording(formData: FormData) {
  const session = await requireAdmin();
  const classId = String(formData.get('classId') ?? '');
  let msg = 'New broadcast ready: the teacher can stream into it from OBS now.';
  try {
    // The teacher's earlier consent confirmation carries over (startRecording checks it is there).
    await startRecording(session.user, { classId });
  } catch (err) {
    msg = failure(err);
  }
  done(msg);
}

/** Rotate key: the teacher's old stream key stops working; they paste the new one into OBS. */
export async function rotateTeacherStream(formData: FormData) {
  await requireAdmin();
  const teacherId = String(formData.get('teacherId') ?? '');
  let msg = 'New stream key made. The teacher must copy it into OBS again from their Classes page.';
  try {
    if (!(await prisma.teacherStream.findUnique({ where: { teacherId } }))) throw new Error('That teacher has no stream yet.');
    await rotateStream(teacherId);
  } catch (err) {
    msg = failure(err);
  }
  done(msg);
}
