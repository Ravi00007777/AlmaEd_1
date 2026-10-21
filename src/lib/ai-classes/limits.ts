// AI general classes: how many doubts a student may ask. At most one every 5 s and 6 a minute (a
// child tapping repeatedly), and AI_CLASS_DAILY_DOUBTS a day (default 30), counted from the doubts
// saved in ai_class_turns.
import { prisma } from '../prisma';

export const dailyCap = () => Math.max(1, Number(process.env.AI_CLASS_DAILY_DOUBTS) || 30);

/** 'slow' (too fast, try again in a moment), 'daily' (today's doubts are used up), or null. */
export async function doubtLimit(studentId: string, now = new Date()): Promise<'slow' | 'daily' | null> {
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const [lastMinute, lastFive, today] = await Promise.all([
    prisma.aiClassTurn.count({ where: { studentId, createdAt: { gt: ago(60_000) } } }),
    prisma.aiClassTurn.count({ where: { studentId, createdAt: { gt: ago(5_000) } } }),
    prisma.aiClassTurn.count({ where: { studentId, createdAt: { gt: ago(24 * 3600_000) } } }),
  ]);
  if (today >= dailyCap()) return 'daily';
  if (lastFive > 0 || lastMinute >= 6) return 'slow';
  return null;
}
