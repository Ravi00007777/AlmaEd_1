'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { parseQuiz, score, type Question } from '@/lib/quiz';
import { teacherRestrictions } from '@/lib/teacher-restrictions';

const back = (msg: string) => redirect(`/teacher/quizzes?msg=${encodeURIComponent(msg)}`);

/** The batch's teacher posts a quiz. */
export async function createQuiz(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  if ((await teacherRestrictions()).quizzes) return back('Quizzes are switched off by admin.');
  const batchId = String(formData.get('batchId') ?? '');
  const title = String(formData.get('title') ?? '').trim().slice(0, 120);
  if (!title) return back('Give the quiz a title.');
  const batch = await prisma.batch.findFirst({ where: { id: batchId, teacherId: session.user.id, archivedAt: null }, select: { id: true } });
  if (!batch) return back('Pick one of your batches.');
  const parsed = parseQuiz(String(formData.get('questions') ?? ''));
  if ('error' in parsed) return back(parsed.error);
  await prisma.quiz.create({ data: { batchId, title, questions: parsed.questions, createdById: session.user.id } });
  revalidatePath('/teacher/quizzes');
  back(`Posted “${title}” with ${parsed.questions.length} questions.`);
}

/** The teacher removes a quiz nobody has attempted yet. */
export async function deleteQuiz(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'TEACHER') return;
  if ((await teacherRestrictions()).quizzes) return back('Quizzes are switched off by admin.');
  await prisma.quiz.deleteMany({ where: { id: String(formData.get('id') ?? ''), batch: { teacherId: session.user.id }, attempts: { none: {} } } });
  revalidatePath('/teacher/quizzes');
}

/** A student of the batch submits their one attempt; it's marked at once. */
export async function submitQuiz(formData: FormData) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const studentId = session.user.id;
  const quiz = await prisma.quiz.findFirst({
    where: { id: String(formData.get('quizId') ?? ''), batch: { archivedAt: null, students: { some: { studentId } } } },
    select: { id: true, questions: true },
  });
  if (!quiz) return;
  const questions = quiz.questions as unknown as Question[];
  const answers = questions.map((_, i) => {
    const v = formData.get(`q${i}`);
    return v === null ? -1 : Number(v);
  });
  await prisma.quizAttempt.createMany({
    data: [{ quizId: quiz.id, studentId, answers, score: score(questions, answers), total: questions.length }],
    skipDuplicates: true, // one attempt: a second submit changes nothing
  });
  revalidatePath(`/student/quizzes/${quiz.id}`);
  redirect(`/student/quizzes/${quiz.id}`);
}
