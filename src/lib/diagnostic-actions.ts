'use server';

import { createHash, randomBytes } from 'crypto';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { createLead } from '@/lib/lead-actions';
import { SKILL_LABEL, SKILLS, pickQuestions, score, type SkillScores } from '@/lib/diagnostic';

const ATTEMPTS_PER_HOUR = 20;

/** Starts a test for a class and subject (public), rate-limited per visitor, and opens it. */
export async function startDiagnostic(formData: FormData) {
  const grade = String(formData.get('grade') ?? '').slice(0, 10);
  const subject = String(formData.get('subject') ?? '').slice(0, 40);
  const bank = await prisma.diagnosticQuestion.findMany({ where: { grade, subject, active: true }, select: { id: true, skill: true } });
  if (bank.length === 0) redirect(`/diagnostic?none=1&grade=${encodeURIComponent(grade)}&subject=${encodeURIComponent(subject)}`);

  const ip = headers().get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const ipHash = ip ? createHash('sha256').update(`${process.env.NEXTAUTH_SECRET ?? ''}|${ip}`).digest('hex').slice(0, 32) : null;
  if (ipHash && (await prisma.diagnosticAttempt.count({ where: { ipHash, createdAt: { gte: new Date(Date.now() - 3600e3) } } })) >= ATTEMPTS_PER_HOUR) {
    redirect('/diagnostic?busy=1');
  }
  const token = randomBytes(16).toString('base64url');
  await prisma.diagnosticAttempt.create({ data: { token, grade, subject, questionIds: pickQuestions(bank).map((q) => q.id), ipHash } });
  redirect(`/diagnostic/${token}`);
}

/** Marks a test once. Answers are option indexes in question order, -1 = unanswered. */
export async function submitDiagnostic(token: string, answers: number[]) {
  const attempt = await prisma.diagnosticAttempt.findUnique({ where: { token } });
  if (!attempt || attempt.submittedAt) return;
  const qs = await prisma.diagnosticQuestion.findMany({ where: { id: { in: attempt.questionIds } }, select: { id: true, skill: true, answerIndex: true } });
  const ordered = attempt.questionIds.map((id) => qs.find((q) => q.id === id)).filter((q): q is (typeof qs)[number] => !!q);
  const clean = ordered.map((_, i) => (Number.isInteger(answers[i]) ? answers[i]! : -1));
  const { right, bySkill } = score(ordered, clean);
  await prisma.diagnosticAttempt.update({
    where: { token },
    data: { answers: clean, score: right, skillScores: bySkill, submittedAt: new Date(), durationSec: Math.round((Date.now() - attempt.createdAt.getTime()) / 1000) },
  });
  revalidatePath(`/diagnostic/${token}`);
}

/** The parent's details unlock the report; the family becomes a lead with the result as its first note. */
export async function unlockReport(_: unknown, formData: FormData): Promise<{ error?: string }> {
  const token = String(formData.get('token') ?? '');
  const attempt = await prisma.diagnosticAttempt.findUnique({ where: { token } });
  if (!attempt?.submittedAt) return { error: 'Please finish the test first.' };
  if (attempt.leadId) return {};
  const res = await createLead({
    source: 'diagnostic',
    grade: attempt.grade,
    subjects: [attempt.subject],
    parentName: String(formData.get('parentName') ?? ''),
    phone: String(formData.get('phone') ?? ''),
    email: String(formData.get('email') ?? ''),
    website: String(formData.get('website') ?? ''),
  });
  if (!res.ok) return { error: res.error };
  if (!res.id) return {}; // honeypot
  const s = attempt.skillScores as SkillScores;
  await prisma.$transaction([
    prisma.diagnosticAttempt.update({ where: { token }, data: { leadId: res.id } }),
    prisma.leadNote.create({
      data: {
        leadId: res.id,
        authorId: 'system',
        body:
          `Diagnostic (${attempt.subject}, ${attempt.grade === 'college' ? 'College' : `Class ${attempt.grade}`}): ${attempt.score}/${attempt.questionIds.length}. ` +
          SKILLS.filter((k) => s[k]?.total).map((k) => `${SKILL_LABEL[k]} ${s[k].right}/${s[k].total}`).join(', ') +
          `. Report: /diagnostic/${token}`,
      },
    }),
  ]);
  revalidatePath(`/diagnostic/${token}`);
  return {};
}
