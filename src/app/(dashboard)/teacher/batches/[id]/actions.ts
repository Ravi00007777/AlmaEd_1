'use server';

import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { isDriveLink } from '@/lib/drive-link';
import { formatIst } from '@/lib/ist';
import { revalidatePath } from 'next/cache';
import { sendEmails } from '@/lib/notify';

const uploadSchema = z.object({
  batchId: z.string().min(1),
  title: z.string().min(1, 'Title is required'),
  type: z.enum(['ASSIGNMENT', 'TEST', 'NOTE']),
  dueAt: z.string().optional(),
  // Files live on Google Drive, so the platform's storage stays empty.
  link: z.string().trim().refine(isDriveLink, 'Paste a Google Drive link (https://drive.google.com/…)'),
});

export async function uploadResource(_: unknown, formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') {
    return { error: 'Not authorized.' };
  }

  const parsed = uploadSchema.safeParse({
    batchId: formData.get('batchId'),
    title: formData.get('title'),
    type: formData.get('type'),
    dueAt: formData.get('dueAt') || undefined,
    link: formData.get('link') ?? '',
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid input' };
  }

  const batch = await prisma.batch.findUnique({ where: { id: parsed.data.batchId } });
  if (!batch || batch.archivedAt || batch.teacherId !== session.user.id) {
    return { error: 'Not authorized for this batch.' };
  }

  const resource = await prisma.resource.create({
    data: {
      batchId: parsed.data.batchId,
      uploadedById: session.user.id,
      title: parsed.data.title,
      type: parsed.data.type,
      fileUrl: parsed.data.link,
    },
  });

  // TEMPORARY: the running dev server's Prisma Client predates the
  // migration that added `dueAt` (it's on disk and in the DB, just not in
  // this process's loaded client until the server restarts — see
  // LESSONS.md). Setting it via raw SQL sidesteps that instead of needing
  // a restart. Once the server has been restarted at least once since,
  // delete this block and pass `dueAt` directly in the `create()` above.
  if (parsed.data.dueAt) {
    await prisma.$executeRaw`UPDATE "Resource" SET "dueAt" = ${new Date(parsed.data.dueAt)} WHERE id = ${resource.id}`;
  }

  const members = await prisma.batchStudent.findMany({
    where: { batchId: parsed.data.batchId },
    include: { student: { select: { email: true, altEmails: true } } },
  });

  const typeLabel = parsed.data.type.charAt(0) + parsed.data.type.slice(1).toLowerCase();
  await sendEmails(
    members.map((m) => m.student),
    `New ${typeLabel.toLowerCase()} shared: ${parsed.data.title}`,
    `<p>A new ${typeLabel.toLowerCase()} was shared in <strong>${batch.name}</strong>:</p>
     <p><strong>${parsed.data.title}</strong></p>
     ${parsed.data.dueAt ? `<p>Deadline: ${formatIst(parsed.data.dueAt)}</p>` : ''}
     <p><a href="${parsed.data.link}">View / download</a></p>`,
  );

  revalidatePath(`/teacher/batches/${parsed.data.batchId}`);
  revalidatePath(`/student/batches/${parsed.data.batchId}`);
  return { error: undefined };
}
