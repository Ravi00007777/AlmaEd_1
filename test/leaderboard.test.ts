import { test } from 'node:test';
import assert from 'node:assert/strict';
import { level, points, rank } from '../src/lib/leaderboard';

test('points: attending 5, homework 3, a quiz or a Big Day room 2, the rest 1', () => {
  const none = { quizzesTaken: 0, homeworkSubmitted: 0, postsWritten: 0 };
  assert.equal(points({ classesAttended: 2, classesRated: 3, puzzlesSolved: 4, doubtsAsked: 1, bigDayRooms: 1, ...none }), 20);
  assert.equal(points({ classesAttended: 0, classesRated: 0, puzzlesSolved: 0, doubtsAsked: 0, bigDayRooms: 0, quizzesTaken: 2, homeworkSubmitted: 1, postsWritten: 3 }), 10);
});

test('level: thresholds and the next level', () => {
  assert.equal(level(0).name, 'Starter');
  assert.equal(level(9).next?.name, 'Explorer');
  assert.equal(level(10).name, 'Explorer');
  assert.equal(level(9999).name, 'Legend');
  assert.equal(level(9999).next, null);
});

test('rank: ties share a rank', () => {
  assert.deepEqual(
    rank([{ id: 'a', points: 5 }, { id: 'b', points: 9 }, { id: 'c', points: 5 }]).map((r) => [r.id, r.rank]),
    [['b', 1], ['a', 2], ['c', 2]],
  );
});
