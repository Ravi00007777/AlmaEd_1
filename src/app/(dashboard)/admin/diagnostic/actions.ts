'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { SKILLS } from '@/lib/diagnostic';

const questionSchema = z
  .object({
    grade: z.string().min(1).max(10),
    subject: z.string().min(1).max(40),
    skill: z.enum(SKILLS),
    prompt: z.string().trim().min(3).max(1000),
    // One option a line, 2 to 6 of them.
    options: z.string().transform((s) => s.split('\n').map((o) => o.trim()).filter(Boolean)).pipe(z.array(z.string().max(300)).min(2).max(6)),
    answer: z.coerce.number().int().min(1),
    active: z.boolean(),
  })
  .refine((q) => q.answer <= q.options.length, { message: 'The answer must be one of the options.' });

/** Adds a question (no id) or saves one (id). A question is never deleted, only switched off. */
export async function saveQuestion(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'ADMIN') throw new Error('Not authorized.');
  const parsed = questionSchema.safeParse({
    grade: formData.get('grade'),
    subject: formData.get('subject'),
    skill: formData.get('skill'),
    prompt: formData.get('prompt'),
    options: String(formData.get('options') ?? ''),
    answer: formData.get('answer'),
    active: formData.get('active') === 'on',
  });
  if (!parsed.success) return;
  const { answer, ...q } = parsed.data;
  const data = { ...q, answerIndex: answer - 1 };
  const id = String(formData.get('id') ?? '');
  if (id) await prisma.diagnosticQuestion.update({ where: { id }, data: { ...data, isSample: false } });
  else await prisma.diagnosticQuestion.create({ data });
  revalidatePath('/admin/diagnostic');
}
