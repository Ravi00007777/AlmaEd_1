'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { GAMES, type GameId } from '@/lib/fraction-games';
import { CHECKS, CHECK_LESSON, mark, type CheckKind } from '@/lib/fraction-check';

// A finished round of Almo's fraction games, kept like a practice question (ai_class_attempts, lesson
// "fraction-games"): which round, and how many wrong tries before the right answer. Best-effort: a
// failed save never stops the game.
export async function saveGameRound(game: GameId, round: number, tries: number) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  if (!GAMES.some((g) => g.id === game && round >= 0 && round < g.rounds.length) || !Number.isInteger(tries) || tries < 0 || tries > 50) return;
  await prisma.aiClassAttempt
    .create({
      data: {
        studentId: session.user.id,
        lessonId: 'fraction-games',
        questionId: `${game}-${round}`,
        conceptId: game,
        attempts: tries + 1,
        hintLevel: Math.min(tries, 3),
        solved: true,
        finishedAt: new Date(),
      },
    })
    .catch((err) => console.error('[fraction-games] save failed:', err instanceof Error ? err.message : err));
}

/**
 * The Fractions class's before-and-after check (src/lib/fraction-check.ts): marked here from the
 * picks, one row a question (ai_class_attempts), and the score returned. Not saved if the tables are
 * missing; the student still sees their score.
 */
export async function saveCheck(kind: CheckKind, picks: number[]) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT' || !(kind in CHECKS) || !Array.isArray(picks) || picks.length !== CHECKS[kind].length) return null;
  const right = mark(kind, picks);
  const at = new Date();
  await prisma.aiClassAttempt
    .createMany({
      data: CHECKS[kind].map((q, i) => ({
        studentId: session.user.id,
        lessonId: CHECK_LESSON[kind],
        questionId: q.id,
        conceptId: q.skill,
        attempts: 1,
        solved: right[i]!,
        answers: [String(picks[i])],
        startedAt: at,
        finishedAt: at,
      })),
    })
    .catch((err) => console.error('[fraction-check] save failed:', err instanceof Error ? err.message : err));
  return right.filter(Boolean).length;
}
