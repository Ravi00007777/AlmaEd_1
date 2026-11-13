import type { Progress } from '@/lib/badges';

// Leaderboard points: the badges' progress, plus quizzes, homework and discussion posts. Attending counts most.
export type Activity = Progress & { quizzesTaken: number; homeworkSubmitted: number; postsWritten: number };
export const POINTS: Record<keyof Activity, number> = {
  classesAttended: 5,
  classesRated: 1,
  puzzlesSolved: 1,
  doubtsAsked: 1,
  bigDayRooms: 2,
  quizzesTaken: 2,
  homeworkSubmitted: 3,
  postsWritten: 1,
};
export type Weights = Record<keyof Activity, number>;
export const points = (p: Activity, w: Weights = POINTS) => (Object.keys(POINTS) as (keyof Activity)[]).reduce((sum, k) => sum + p[k] * w[k], 0);

// What each activity is called on the admin's points form and the student's leaderboard card.
export const ACTIVITY_LABELS: Record<keyof Activity, string> = {
  classesAttended: 'Attend a class',
  homeworkSubmitted: 'Submit homework',
  quizzesTaken: 'Take a quiz',
  bigDayRooms: 'Finish a Big Day room',
  classesRated: 'Rate a class',
  puzzlesSolved: 'Solve a game round',
  doubtsAsked: 'Ask a doubt',
  postsWritten: 'Post in a discussion',
};

/** Admin's saved points (JSON) over the defaults; anything missing or not 0–50 keeps its default. */
export function parseWeights(json: string | null | undefined): Weights {
  let saved: Record<string, unknown> = {};
  try {
    saved = json ? JSON.parse(json) : {};
  } catch {}
  return Object.fromEntries(
    (Object.keys(POINTS) as (keyof Activity)[]).map((k) => {
      const v = saved[k];
      return [k, Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 50 ? v : POINTS[k]];
    }),
  ) as Weights;
}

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
