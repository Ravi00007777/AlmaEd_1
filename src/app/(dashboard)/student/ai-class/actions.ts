'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { GAMES, type GameId } from '@/lib/fraction-games';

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
