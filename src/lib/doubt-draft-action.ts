'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { askJson } from '@/lib/ai-json';
import { getDoubtThread } from '@/lib/doubts';
import { scrub } from '@/lib/meet-notes';

const SCHEMA = { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] };

/**
 * The batch's teacher: an AI draft of their next reply in a student's doubt thread. It only fills
 * the message box; the teacher reads, edits and sends it. Speakers go to the AI as Student and
 * Teacher, with contact details removed.
 */
export async function draftDoubtReply(batchId: string, studentId: string): Promise<{ text?: string; error?: string }> {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return { error: 'Teachers only.' };
  const batch = await prisma.batch.findFirst({
    where: { id: batchId, teacherId: session.user.id, archivedAt: null, students: { some: { studentId } } },
    select: { id: true },
  });
  if (!batch) return { error: 'Not your student.' };
  const thread = (await getDoubtThread(batchId, studentId)).slice(-12);
  if (!thread.some((m) => m.senderId === studentId)) return { error: 'No question from the student yet.' };
  const lines = thread.map((m) => `${m.senderId === studentId ? 'Student' : 'Teacher'}: ${m.body ? scrub(m.body).slice(0, 800) : ''}${m.imageUrl ? ' [sent a photo]' : ''}`);
  const r = await askJson<{ reply: string }>(
    "You help a teacher at AlmaED, an Indian online coaching centre, answer a school student's doubt in a private chat. Write the teacher's next message: warm and clear, under 120 words, explaining step by step with a small example where it helps, and ending with one short question to check the student understood. If a photo was sent, ask the student to type the step they are stuck on. If the message is about fees, class timings or anything not about studies, say the AlmaED team will help. Plain text, no LaTeX, no names or contact details.",
    `The chat so far, oldest first:\n${lines.join('\n')}`,
    SCHEMA,
  );
  const text = r?.reply?.trim();
  return text ? { text: text.slice(0, 1500) } : { error: 'The AI didn’t answer. Try again in a minute.' };
}
