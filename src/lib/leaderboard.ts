import type { Progress } from '@/lib/badges';

// Leaderboard points, from the same progress as the badges: attending counts most.
export const POINTS: Record<keyof Progress, number> = { classesAttended: 5, classesRated: 1, puzzlesSolved: 1, doubtsAsked: 1, bigDayRooms: 2 };
export const points = (p: Progress) => (Object.keys(POINTS) as (keyof Progress)[]).reduce((sum, k) => sum + p[k] * POINTS[k], 0);

export const LEVELS = [
  { name: 'Starter', from: 0 },
  { name: 'Explorer', from: 10 },
  { name: 'Achiever', from: 50 },
  { name: 'Star', from: 100 },
  { name: 'Champion', from: 250 },
  { name: 'Legend', from: 500 },
];

// The level for `pts`, and the next one (null at the top).
export function level(pts: number) {
  const i = LEVELS.findLastIndex((l) => pts >= l.from);
  return { ...LEVELS[i], next: LEVELS[i + 1] ?? null };
}

// Rank 1 = most points; equal points share a rank.
export function rank<T extends { points: number }>(rows: T[]) {
  const sorted = [...rows].sort((a, b) => b.points - a.points);
  return sorted.map((r) => ({ ...r, rank: sorted.findIndex((o) => o.points === r.points) + 1 }));
}
