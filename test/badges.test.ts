import { test } from 'node:test';
import assert from 'node:assert/strict';
import { badges } from '../src/lib/badges';

test('badges: earned at their thresholds, not before', () => {
  const earned = (p: Parameters<typeof badges>[0]) => badges(p).filter((b) => b.earned).map((b) => b.id);
  assert.deepEqual(earned({ classesRated: 0, puzzlesSolved: 9, bigDayRooms: 0, doubtsAsked: 4, classesAttended: 9 }), []);
  assert.deepEqual(earned({ classesRated: 1, puzzlesSolved: 10, bigDayRooms: 9, doubtsAsked: 5, classesAttended: 10 }), ['first-rating', 'attended-10', 'puzzles-10', 'room-1', 'rooms-9', 'doubts-5']);
});
