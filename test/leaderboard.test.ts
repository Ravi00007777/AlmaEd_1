import { test } from 'node:test';
import assert from 'node:assert/strict';
import { level, parseWeights, points, rank } from '../src/lib/leaderboard';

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

test('parseWeights: saved points over the defaults; bad or missing values keep the default', () => {
  const w = parseWeights(JSON.stringify({ classesAttended: 10, postsWritten: 0, quizzesTaken: 99, homeworkSubmitted: 'x' }));
  assert.equal(w.classesAttended, 10);
  assert.equal(w.postsWritten, 0);
  assert.equal(w.quizzesTaken, 2);
  assert.equal(w.homeworkSubmitted, 3);
  assert.deepEqual(parseWeights('not json'), parseWeights(null));
  const none = { classesAttended: 1, classesRated: 0, puzzlesSolved: 0, doubtsAsked: 0, bigDayRooms: 0, quizzesTaken: 0, homeworkSubmitted: 0, postsWritten: 0 };
  assert.equal(points(none, w), 10);
});
