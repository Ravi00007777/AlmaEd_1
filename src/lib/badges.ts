// The student's badges, worked out from what they have already done (no table of its own).
export type Progress = { classesRated: number; puzzlesSolved: number; bigDayRooms: number; doubtsAsked: number; classesAttended: number };
export type Badge = { id: string; name: string; emoji: string; earned: boolean; hint: string };

const LADDER: { id: string; name: string; emoji: string; of: keyof Progress; need: number; hint: string }[] = [
  { id: 'first-rating', name: 'Class critic', emoji: '⭐', of: 'classesRated', need: 1, hint: 'Rate a class' },
  { id: 'ratings-10', name: 'Loyal learner', emoji: '🎓', of: 'classesRated', need: 10, hint: 'Rate 10 classes' },
  { id: 'attended-10', name: 'Never miss', emoji: '📅', of: 'classesAttended', need: 10, hint: 'Attend 10 classes' },
  { id: 'puzzles-10', name: 'Puzzle solver', emoji: '🧩', of: 'puzzlesSolved', need: 10, hint: 'Solve 10 game rounds' },
  { id: 'puzzles-50', name: 'Fraction champ', emoji: '🏆', of: 'puzzlesSolved', need: 50, hint: 'Solve 50 game rounds' },
  { id: 'room-1', name: 'First room', emoji: '🏠', of: 'bigDayRooms', need: 1, hint: "Finish a room in Almo's Big Day" },
  { id: 'rooms-9', name: 'Home Helper', emoji: '🎂', of: 'bigDayRooms', need: 9, hint: "Finish all 9 rooms of Almo's Big Day" },
  { id: 'doubts-5', name: 'Curious mind', emoji: '💡', of: 'doubtsAsked', need: 5, hint: 'Ask 5 doubts in the AI class' },
];

export const badges = (p: Progress): Badge[] =>
  LADDER.map(({ of, need, ...b }) => ({ ...b, earned: p[of] >= need }));
