// AI general classes: practice questions on the server. Each try at a question is a row
// (ai_class_attempts) holding the hint ladder's state, so the class only ever gets what the ladder
// allows: the hints up to the current level, and the answer and solution only once it is solved or
// level 4 is reached. Marking is exact (questions.ts); a finished question updates the concept's mastery.
import type { AiClassAttempt } from '@prisma/client';
import { prisma } from '../prisma';
import { canShowMe, climb, type Ladder, type LadderAction } from './ladder';
import { BKT, hintDelayMs, updateMastery } from './mastery';
import { clipId } from './lesson';
import { BANKS, isCorrect, misconception, readAnswer, type Question } from './questions';

export type Feedback = { correct: boolean; misconception: { id: string; hint: string; clip: string } | null };

export type PracticeView = {
  attemptId: string;
  questionId: string;
  conceptId: string;
  difficulty: number;
  prompt: string;
  level: number;
  attempts: number;
  solved: boolean;
  revealed: boolean;
  canShowMe: boolean;
  hintDelayMs: number;
  // Hints up to the current level (level 2 has a picture), each with its narration clip id.
  hints: { level: number; text: string; scene?: unknown[]; clip: string }[];
  promptClip: string;
  // Only once solved or revealed.
  answer: string | null;
  solution: { text: string; clip: string } | null;
};

const ladderOf = (a: AiClassAttempt): Ladder => ({ attempts: a.attempts, hintLevel: a.hintLevel, solved: a.solved, revealed: a.revealed });

export async function masteryOf(studentId: string, lessonId: string): Promise<Record<string, number>> {
  const rows = await prisma.aiClassMastery.findMany({ where: { studentId, lessonId }, select: { conceptId: true, p: true } });
  return Object.fromEntries(rows.map((r) => [r.conceptId, r.p]));
}

export function view(a: AiClassAttempt, q: Question, mastery: number): PracticeView {
  const done = a.solved || a.revealed;
  return {
    attemptId: a.id,
    questionId: q.id,
    conceptId: q.conceptId,
    difficulty: q.difficulty,
    prompt: q.prompt,
    level: a.hintLevel,
    attempts: a.attempts,
    solved: a.solved,
    revealed: a.revealed,
    canShowMe: canShowMe(ladderOf(a)),
    hintDelayMs: hintDelayMs(mastery),
    hints: q.hints.slice(0, Math.min(a.hintLevel, 3)).map((h, i) => ({ level: i + 1, text: h.text, ...('scene' in h ? { scene: h.scene } : {}), clip: clipId.hint(q.id, i + 1) })),
    promptClip: clipId.question(q.id),
    answer: done ? q.answer : null,
    solution: done ? { text: q.solution, clip: clipId.solution(q.id) } : null,
  };
}

export async function startAttempt(studentId: string, lessonId: string, q: Question) {
  const a = await prisma.aiClassAttempt.create({ data: { studentId, lessonId, questionId: q.id, conceptId: q.conceptId } });
  const p = (await masteryOf(studentId, lessonId))[q.conceptId] ?? BKT.init;
  return view(a, q, p);
}

/** The student's own attempt and its question, or null. */
export async function loadAttempt(studentId: string, attemptId: string) {
  const a = await prisma.aiClassAttempt.findFirst({ where: { id: attemptId, studentId } });
  const q = a && BANKS[a.lessonId]?.questions.find((x) => x.id === a.questionId);
  return a && q ? { attempt: a, question: q } : null;
}

/** Applies an answer, a Hint or Show me tap; saves the ladder (and, when it finishes, the mastery). */
export async function act(a: AiClassAttempt, q: Question, action: { type: 'answer'; answer: string } | { type: 'hint' } | { type: 'showMe' }) {
  let feedback: Feedback | null = null;
  let step: LadderAction;
  if (action.type === 'answer') {
    const correct = isCorrect(q, action.answer);
    const m = correct ? null : misconception(q, action.answer);
    feedback = { correct, misconception: m && { id: m.id, hint: m.hint, clip: clipId.misconception(q.id, m.id) } };
    step = { type: 'attempt', correct };
  } else step = action;
  const before = ladderOf(a);
  const after = climb(before, step);
  const finished = (after.solved || after.revealed) && !(before.solved || before.revealed);
  const answer = action.type === 'answer' ? readAnswer(action.answer) ?? action.answer.slice(0, 20) : null;
  const saved = await prisma.aiClassAttempt.update({
    where: { id: a.id },
    data: {
      ...after,
      ...(answer ? { answers: { push: answer } } : {}),
      ...(feedback?.misconception ? { misconceptions: { push: feedback.misconception.id } } : {}),
      ...(finished ? { finishedAt: new Date() } : {}),
    },
  });
  const all = await masteryOf(a.studentId, a.lessonId);
  let p = all[q.conceptId] ?? BKT.init;
  if (finished) {
    p = updateMastery(p, after.solved, after.hintLevel);
    const where = { studentId_lessonId_conceptId: { studentId: a.studentId, lessonId: a.lessonId, conceptId: q.conceptId } };
    await prisma.aiClassMastery.upsert({ where, create: { studentId: a.studentId, lessonId: a.lessonId, conceptId: q.conceptId, p }, update: { p } });
  }
  return { view: view(saved, q, p), feedback };
}
