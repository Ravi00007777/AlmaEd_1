'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { containsContactInfo, containsPaymentTalk } from '@/lib/contact-filter';
import { isCoTeacher } from '@/lib/co-teacher';

export type PostResult = { error?: string; ok?: boolean } | undefined;

// The batch's teacher, one of its students, or admin.
async function member(batchId: string) {
  const session = await auth();
  if (!session) return null;
  const { id, role } = session.user;
  if (role === 'ADMIN') return session.user;
  const batch = await prisma.batch.findFirst({
    where: { id: batchId, archivedAt: null, OR: [{ teacherId: id }, { coTeachers: { some: { teacherId: id } } }, { students: { some: { studentId: id } } }] },
    select: { teacherId: true },
  });
  return batch ? session.user : null;
}

const paths = (batchId: string) => {
  revalidatePath(`/teacher/batches/${batchId}`);
  revalidatePath(`/student/batches/${batchId}`);
};

export async function addBatchPost(_: PostResult, formData: FormData): Promise<PostResult> {
  const batchId = String(formData.get('batchId') ?? '');
  const parentId = String(formData.get('parentId') ?? '') || null;
  const body = String(formData.get('body') ?? '').trim().slice(0, 2000);
  const user = await member(batchId);
  if (!user) return { error: 'Not authorized.' };
  if (!body) return { error: 'Write something first.' };
  if (containsContactInfo(body)) return { error: 'Please keep contact details (email, phone) off the platform.' };
  if (containsPaymentTalk(body, { strict: user.role === 'TEACHER' })) return { error: 'Fees and payments are handled by the AlmaEd team, not here.' };
  if (parentId && !(await prisma.batchPost.findFirst({ where: { id: parentId, batchId, parentId: null } }))) return { error: 'That post is gone.' };
  await prisma.batchPost.create({ data: { batchId, parentId, body, authorId: user.id } });
  paths(batchId);
  return { ok: true };
}

/** Teacher or admin: pin or unpin a post. */
export async function togglePin(formData: FormData) {
  const post = await prisma.batchPost.findUnique({ where: { id: String(formData.get('id') ?? '') }, include: { batch: { select: { teacherId: true } } } });
  const user = post && (await member(post.batchId));
  if (!post || !user || (user.role !== 'ADMIN' && user.id !== post.batch.teacherId && !(await isCoTeacher(post.batchId, user.id)))) return;
  await prisma.batchPost.update({ where: { id: post.id }, data: { pinned: !post.pinned } });
  paths(post.batchId);
}

/** The author, the batch's teacher or admin: delete a post (and its replies). */
export async function deleteBatchPost(formData: FormData) {
  const post = await prisma.batchPost.findUnique({ where: { id: String(formData.get('id') ?? '') }, include: { batch: { select: { teacherId: true } } } });
  const user = post && (await member(post.batchId));
  if (!post || !user || (user.role !== 'ADMIN' && user.id !== post.authorId && user.id !== post.batch.teacherId && !(await isCoTeacher(post.batchId, user.id)))) return;
  await prisma.batchPost.delete({ where: { id: post.id } });
  paths(post.batchId);
}

/** The batch's teacher or admin: post a poll (a question and 2–4 options, one per line). */
export async function addPoll(_: PostResult, formData: FormData): Promise<PostResult> {
  const batchId = String(formData.get('batchId') ?? '');
  const body = String(formData.get('question') ?? '').trim().slice(0, 300);
  const options = String(formData.get('options') ?? '').split('\n').map((o) => o.trim().slice(0, 100)).filter(Boolean);
  const user = await member(batchId);
  if (!user || user.role === 'STUDENT') return { error: 'Not authorized.' };
  if (!body) return { error: 'Write the question.' };
  if (options.length < 2 || options.length > 4) return { error: 'Give 2 to 4 options, one per line.' };
  if (containsContactInfo(`${body} ${options.join(' ')}`)) return { error: 'Please keep contact details (email, phone) off the platform.' };
  await prisma.batchPost.create({ data: { batchId, body, authorId: user.id, poll: { create: { options } } } });
  paths(batchId);
  return { ok: true };
}

/** A member of the batch votes once. */
export async function votePoll(formData: FormData) {
  const postId = String(formData.get('postId') ?? '');
  const option = Number(formData.get('option'));
  const poll = await prisma.postPoll.findUnique({ where: { postId }, include: { post: { select: { batchId: true } } } });
  const user = poll && (await member(poll.post.batchId));
  if (!poll || !user || !Number.isInteger(option) || option < 0 || option >= (poll.options as string[]).length) return;
  await prisma.pollVote.createMany({ data: [{ postId, userId: user.id, option }], skipDuplicates: true });
  paths(poll.post.batchId);
}
