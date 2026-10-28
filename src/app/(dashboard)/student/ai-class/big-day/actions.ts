'use server';

import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { EPISODES, ROOM_IDEA } from '@/lib/big-day';

// Almo's Big Day, kept like the games' rounds (ai_class_attempts, lesson "big-day"): each finished round,
// Almo's mistake caught and big job, with the room's idea as a misconception when it took more than one
// try; and each finished room ("roomN-done"). Best-effort: a failed save never stops the day.
const LESSON = 'big-day';

export async function saveBeat(room: number, beat: 'round' | 'mistake' | 'boss', index: number, tries: number) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT') return;
  const ep = EPISODES[room];
  if (!ep || !['round', 'mistake', 'boss'].includes(beat) || !Number.isInteger(index) || index < 0 || index >= (beat === 'round' ? ep.rounds.length : 1)) return;
  if (!Number.isInteger(tries) || tries < 0 || tries > 50) return;
  await prisma.aiClassAttempt
    .create({
      data: {
        studentId: session.user.id,
        lessonId: LESSON,
        questionId: `room${room + 1}-${beat}${index}`,
        conceptId: ROOM_IDEA[room]!,
        attempts: tries + 1,
        hintLevel: Math.min(tries, 3),
        misconceptions: tries > 0 ? [ROOM_IDEA[room]!] : [],
        solved: true,
        finishedAt: new Date(),
      },
    })
    .catch((err) => console.error('[big-day] save failed:', err instanceof Error ? err.message : err));
}

export async function saveRoomDone(room: number) {
  const session = await auth();
  if (session?.user.role !== 'STUDENT' || !EPISODES[room]) return;
  await prisma.aiClassAttempt
    .create({ data: { studentId: session.user.id, lessonId: LESSON, questionId: `room${room + 1}-done`, conceptId: ROOM_IDEA[room]!, attempts: 1, solved: true, finishedAt: new Date() } })
    .catch((err) => console.error('[big-day] save failed:', err instanceof Error ? err.message : err));
}
