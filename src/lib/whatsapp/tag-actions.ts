'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { normalizeTag, RESERVED_TAGS } from './routing';

// Tags are what a teacher or parent types in WhatsApp to pick a student or a
// whole batch, so they must be short and unambiguous for the people who use
// them: unique across one teacher's batches, and across one parent's children.

async function requireAdmin() {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
}

const invalid = (raw: string) =>
  RESERVED_TAGS.includes(raw.replace(/^#/, '').toLowerCase())
    ? `#${raw.replace(/^#/, '').toLowerCase()} is a reserved word.`
    : 'Use 1-20 letters, digits, - or _.';

/** Renames the tag that addresses a whole batch, e.g. #math8. */
export async function saveBatchTag(_: unknown, formData: FormData) {
  await requireAdmin();
  const batchId = String(formData.get('batchId') ?? '');
  const raw = String(formData.get('tag') ?? '');
  const tag = normalizeTag(raw, '');
  if (!tag) return { error: invalid(raw) };

  const batch = await prisma.batch.findUnique({ where: { id: batchId }, select: { teacherId: true } });
  if (!batch) return { error: 'Batch not found.' };

  const clash = await prisma.batch.findFirst({
    where: { teacherId: batch.teacherId, tag, NOT: { id: batchId } },
    select: { name: true },
  });
  if (clash) return { error: `#${tag} is already used by ${clash.name}.` };

  await prisma.batch.update({ where: { id: batchId }, data: { tag } });
  revalidatePath(`/admin/batches/${batchId}`);
  return { error: undefined as string | undefined };
}

/** Renames the tag that addresses one student's thread in one batch. */
export async function saveStudentTag(_: unknown, formData: FormData) {
  await requireAdmin();
  const membershipId = String(formData.get('membershipId') ?? '');
  const raw = String(formData.get('tag') ?? '');
  const tag = normalizeTag(raw, '');
  if (!tag) return { error: invalid(raw) };

  const member = await prisma.batchStudent.findUnique({
    where: { id: membershipId },
    include: { batch: { select: { teacherId: true } }, student: { select: { waJid: true } } },
  });
  if (!member) return { error: 'Student not found in this batch.' };

  // A clash for either the teacher or the parent makes "#diya" ambiguous for
  // one of them, so both sides are checked.
  const clash = await prisma.batchStudent.findFirst({
    where: {
      tag,
      NOT: { id: membershipId },
      OR: [
        { batch: { teacherId: member.batch.teacherId } },
        { student: { waJid: member.student.waJid ?? '__none__' } },
      ],
    },
    include: { student: { select: { name: true } }, batch: { select: { name: true } } },
  });
  if (clash) return { error: `#${tag} is already used by ${clash.student.name} in ${clash.batch.name}.` };

  await prisma.batchStudent.update({ where: { id: membershipId }, data: { tag } });
  revalidatePath(`/admin/batches/${member.batchId}`);
  return { error: undefined as string | undefined };
}
