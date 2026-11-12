'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { supabaseAdmin, RESOURCES_BUCKET } from '@/lib/supabase';
import { containsContactInfo, containsPaymentTalk } from '@/lib/contact-filter';

export type HomeworkResult = { error?: string; ok?: string } | undefined;

const MAX_BYTES = 1024 * 1024; // a form sends 1 MB at most; photos are shrunk in the browser first
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

const refresh = (batchId: string) => {
  revalidatePath(`/student/batches/${batchId}`);
  revalidatePath(`/teacher/batches/${batchId}`);
};

/** Student: submit (or, until marked, resubmit) an answer to one of their batch's assignments. */
export async function submitHomework(_: HomeworkResult, formData: FormData): Promise<HomeworkResult> {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return { error: 'Not authorized.' };
  const studentId = session.user.id;
  const resource = await prisma.resource.findFirst({
    where: { id: String(formData.get('resourceId') ?? ''), type: 'ASSIGNMENT', batch: { archivedAt: null, students: { some: { studentId } } } },
    select: { id: true, batchId: true, submissions: { where: { studentId }, select: { markedAt: true, fileUrl: true } } },
  });
  if (!resource) return { error: 'Not authorized.' };
  if (resource.submissions[0]?.markedAt) return { error: 'Already marked.' };

  const answer = String(formData.get('answer') ?? '').trim().slice(0, 5000) || null;
  if (answer && containsContactInfo(answer)) return { error: 'Please keep contact details (email, phone) off the platform.' };
  if (answer && containsPaymentTalk(answer)) return { error: 'Fees and payments are handled by the AlmaEd team, not here.' };

  let fileUrl = resource.submissions[0]?.fileUrl ?? null;
  const file = formData.get('file');
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) return { error: 'That file is too big (1 MB at most).' };
    if (!TYPES.includes(file.type)) return { error: 'Attach a photo (JPG, PNG) or a PDF.' };
    const path = `homework/${resource.batchId}/${studentId}/${resource.id}-${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    const { error } = await supabaseAdmin.storage.from(RESOURCES_BUCKET).upload(path, await file.arrayBuffer(), { contentType: file.type });
    if (error) return { error: `Upload failed: ${error.message}` };
    fileUrl = supabaseAdmin.storage.from(RESOURCES_BUCKET).getPublicUrl(path).data.publicUrl;
  }
  if (!answer && !fileUrl) return { error: 'Write your answer or attach a photo or PDF.' };

  await prisma.homeworkSubmission.upsert({
    where: { resourceId_studentId: { resourceId: resource.id, studentId } },
    create: { resourceId: resource.id, studentId, answer, fileUrl },
    update: { answer, fileUrl, submittedAt: new Date() },
  });
  refresh(resource.batchId);
  return { ok: 'Submitted.' };
}

/** Teacher of the batch: marks and a comment on a submission. */
export async function markHomework(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  const sub = await prisma.homeworkSubmission.findUnique({
    where: { id: String(formData.get('id') ?? '') },
    select: { id: true, resource: { select: { batchId: true, batch: { select: { teacherId: true } } } } },
  });
  if (!sub || sub.resource.batch.teacherId !== session.user.id) return;
  const marks = Number(formData.get('marks'));
  const maxMarks = Number(formData.get('maxMarks'));
  if (!Number.isInteger(marks) || !Number.isInteger(maxMarks) || maxMarks < 1 || maxMarks > 1000 || marks < 0 || marks > maxMarks) return;
  const comment = String(formData.get('comment') ?? '').trim().slice(0, 1000) || null;
  await prisma.homeworkSubmission.update({ where: { id: sub.id }, data: { marks, maxMarks, comment, markedAt: new Date() } });
  refresh(sub.resource.batchId);
}
